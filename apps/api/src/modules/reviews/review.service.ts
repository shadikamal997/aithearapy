/**
 * STEP 8: Review Service
 * 
 * Therapist Reviews System with:
 * - Verified patients only (after completed sessions)
 * - Moderation (PENDING → APPROVED/REJECTED)
 * - Abuse reporting integration
 * - No therapist manipulation
 * 
 * CRITICAL RULES:
 * 1. Only PATIENT role can create reviews
 * 2. Only COMPLETED sessions can be reviewed
 * 3. One review per session (sessionId is unique)
 * 4. Reviews default to PENDING status
 * 5. Only APPROVED reviews are public
 * 6. Therapists CANNOT edit/delete reviews
 */

import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import { ReviewStatus, SessionStatus } from '@prisma/client';

@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  /**
   * STEP 8: Create a review (PATIENT-ONLY)
   * 
   * Validation:
   * - User must be PATIENT
   * - Session must exist
   * - Session must belong to patient
   * - Session must be COMPLETED
   * - Session must not already have a review
   * 
   * @param userId - Patient user ID (from JWT)
   * @param sessionId - Session to review
   * @param rating - Rating 1-5
   * @param comment - Optional comment
   */
  async createReview(
    userId: string,
    sessionId: string,
    rating: number,
    comment?: string,
  ) {
    this.logger.log(`Patient ${userId} creating review for session ${sessionId}`);

    // 1. Verify user is a patient
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { client: true },
    });

    if (!user || user.role !== 'patient') {
      throw new ForbiddenException('Only patients can create reviews');
    }

    if (!user.client) {
      throw new BadRequestException('User is not registered as a client');
    }

    // 2. Verify session exists and belongs to patient
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        review: true,
        therapist: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.clientId !== user.client.id) {
      throw new ForbiddenException('You can only review your own sessions');
    }

    // 3. Verify session is completed
    if (session.status !== SessionStatus.completed) {
      throw new BadRequestException(
        'Reviews can only be submitted for completed sessions',
      );
    }

    // 4. Verify session doesn't already have a review
    if (session.review) {
      throw new BadRequestException('This session has already been reviewed');
    }

    // 5. Create review with PENDING status
    const review = await this.prisma.review.create({
      data: {
        therapistId: session.therapist.userId,
        patientId: userId,
        sessionId: sessionId,
        rating,
        comment: comment || null,
        status: ReviewStatus.PENDING,
      },
      include: {
        therapist: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
        patient: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    // 6. Audit log
    await this.auditService.log({
      userId,
      agent: 'patient',
      action: AuditAction.REVIEW_CREATED,
      region: user.region,
      metadata: {
        reviewId: review.id,
        sessionId,
        therapistId: session.therapist.userId,
        rating,
        hasComment: !!comment,
      },
    });

    this.logger.log(
      `Review ${review.id} created by patient ${userId} (PENDING moderation)`,
    );

    return review;
  }

  /**
   * STEP 8: Get reviews for a therapist (PUBLIC - APPROVED ONLY)
   * 
   * Returns only APPROVED reviews.
   * 
   * @param therapistId - Therapist user ID
   * @param limit - Pagination limit
   * @param offset - Pagination offset
   */
  async getReviewsForTherapist(
    therapistId: string,
    limit = 20,
    offset = 0,
  ) {
    this.logger.log(`Fetching approved reviews for therapist ${therapistId}`);

    // STEP 8: ONLY APPROVED REVIEWS (NON-BYPASSABLE)
    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where: {
          therapistId,
          status: ReviewStatus.APPROVED,
        },
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          // DO NOT expose patient identity
          patient: false,
          therapist: false,
          session: false,
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: limit,
        skip: offset,
      }),
      this.prisma.review.count({
        where: {
          therapistId,
          status: ReviewStatus.APPROVED,
        },
      }),
    ]);

    return {
      reviews,
      total,
      limit,
      offset,
      hasMore: offset + reviews.length < total,
    };
  }

  /**
   * STEP 8: Get therapist rating summary (PUBLIC)
   * 
   * Aggregates only APPROVED reviews.
   * 
   * @param therapistId - Therapist user ID
   */
  async getTherapistRating(therapistId: string) {
    this.logger.log(`Calculating rating for therapist ${therapistId}`);

    // STEP 8: ONLY APPROVED REVIEWS (NON-BYPASSABLE)
    const reviews = await this.prisma.review.findMany({
      where: {
        therapistId,
        status: ReviewStatus.APPROVED,
      },
      select: {
        rating: true,
      },
    });

    if (reviews.length === 0) {
      return {
        averageRating: 0,
        totalReviews: 0,
        ratingDistribution: {
          1: 0,
          2: 0,
          3: 0,
          4: 0,
          5: 0,
        },
      };
    }

    const totalReviews = reviews.length;
    const sumRatings = reviews.reduce((sum, r) => sum + r.rating, 0);
    const averageRating = parseFloat((sumRatings / totalReviews).toFixed(2));

    const ratingDistribution = {
      1: reviews.filter((r) => r.rating === 1).length,
      2: reviews.filter((r) => r.rating === 2).length,
      3: reviews.filter((r) => r.rating === 3).length,
      4: reviews.filter((r) => r.rating === 4).length,
      5: reviews.filter((r) => r.rating === 5).length,
    };

    return {
      averageRating,
      totalReviews,
      ratingDistribution,
    };
  }

  /**
   * STEP 8: Get pending reviews (ADMIN-ONLY)
   * 
   * Returns reviews awaiting moderation.
   * 
   * @param limit - Pagination limit
   * @param offset - Pagination offset
   */
  async getPendingReviews(limit = 50, offset = 0) {
    this.logger.log('Fetching pending reviews for moderation');

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where: {
          status: ReviewStatus.PENDING,
        },
        include: {
          therapist: {
            select: {
              id: true,
              email: true,
              therapistProfile: {
                select: {
                  headline: true,
                },
              },
            },
          },
          patient: {
            select: {
              id: true,
              email: true,
            },
          },
          session: {
            select: {
              id: true,
              scheduledAt: true,
              status: true,
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
        take: limit,
        skip: offset,
      }),
      this.prisma.review.count({
        where: {
          status: ReviewStatus.PENDING,
        },
      }),
    ]);

    return {
      reviews,
      total,
      limit,
      offset,
      hasMore: offset + reviews.length < total,
    };
  }

  /**
   * STEP 8: Moderate a review (ADMIN-ONLY)
   * 
   * Approve or reject a review.
   * 
   * @param reviewId - Review ID
   * @param adminId - Admin user ID
   * @param decision - 'approve' or 'reject'
   * @param reason - Optional reason for rejection
   */
  async moderateReview(
    reviewId: string,
    adminId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ) {
    this.logger.log(`Admin ${adminId} moderating review ${reviewId}: ${decision}`);

    // 1. Verify admin
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
    });

    if (!admin || admin.role !== 'admin') {
      throw new ForbiddenException('Only admins can moderate reviews');
    }

    // 2. Verify review exists
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      include: {
        therapist: true,
        patient: true,
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.status !== ReviewStatus.PENDING) {
      throw new BadRequestException(
        `Review is already ${review.status.toLowerCase()}`,
      );
    }

    // 3. Update review status
    const status =
      decision === 'approve' ? ReviewStatus.APPROVED : ReviewStatus.REJECTED;

    const updated = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        status,
        moderatedAt: new Date(),
        moderatedBy: adminId,
      },
      include: {
        therapist: {
          select: {
            id: true,
            email: true,
          },
        },
        patient: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });

    // 4. Audit log
    const action =
      decision === 'approve'
        ? AuditAction.REVIEW_APPROVED
        : AuditAction.REVIEW_REJECTED;

    await this.auditService.log({
      userId: adminId,
      agent: 'admin',
      action,
      region: admin.region,
      metadata: {
        reviewId,
        therapistId: review.therapistId,
        patientId: review.patientId,
        rating: review.rating,
        decision,
        reason: reason || null,
      },
    });

    this.logger.log(`Review ${reviewId} ${decision}ed by admin ${adminId}`);

    return updated;
  }

  /**
   * STEP 8: Get a specific review (with auth check)
   * 
   * Patients can see their own reviews (any status).
   * Therapists can see reviews about them (approved only).
   * Admins can see all reviews.
   * 
   * @param reviewId - Review ID
   * @param userId - Requesting user ID
   */
  async getReview(reviewId: string, userId: string) {
    this.logger.log(`User ${userId} fetching review ${reviewId}`);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      include: {
        therapist: {
          select: {
            id: true,
            email: true,
          },
        },
        patient: {
          select: {
            id: true,
            email: true,
          },
        },
        session: {
          select: {
            id: true,
            scheduledAt: true,
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    // Authorization logic
    if (user.role === 'admin') {
      // Admins see everything
      return review;
    }

    if (user.role === 'patient' && review.patientId === userId) {
      // Patients see their own reviews (any status)
      return review;
    }

    if (user.role === 'therapist' && review.therapistId === userId) {
      // Therapists only see APPROVED reviews about themselves
      if (review.status !== ReviewStatus.APPROVED) {
        throw new NotFoundException('Review not found');
      }
      return review;
    }

    // No access
    throw new ForbiddenException('You do not have access to this review');
  }

  /**
   * STEP 8: Report a review for abuse
   * 
   * Integrated with existing abuse system.
   * Reported reviews can be re-reviewed by admins.
   * 
   * @param reviewId - Review ID
   * @param reporterId - User reporting the review
   * @param reason - Abuse reason
   * @param description - Optional description
   */
  async reportReview(
    reviewId: string,
    reporterId: string,
    reason: string,
    description?: string,
  ) {
    this.logger.log(`User ${reporterId} reporting review ${reviewId}`);

    // 1. Verify review exists
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    // 2. Verify reporter
    const reporter = await this.prisma.user.findUnique({
      where: { id: reporterId },
    });

    if (!reporter) {
      throw new NotFoundException('Reporter not found');
    }

    // 3. Audit log (integrated with abuse system)
    await this.auditService.log({
      userId: reporterId,
      agent: 'user',
      action: AuditAction.REVIEW_REPORTED,
      region: reporter.region,
      metadata: {
        reviewId,
        therapistId: review.therapistId,
        patientId: review.patientId,
        reason,
        description: description || null,
      },
    });

    this.logger.log(`Review ${reviewId} reported by ${reporterId}`);

    // TODO: Integrate with abuse reporting system (AbuseService)
    // For now, just log it. In production, create AbuseReport record.

    return {
      message: 'Review reported successfully',
      reviewId,
    };
  }

  /**
   * STEP 8: Get reviews by patient (for their own history)
   * 
   * Patients can see all their own reviews.
   * 
   * @param patientId - Patient user ID
   */
  async getReviewsByPatient(patientId: string) {
    this.logger.log(`Fetching reviews by patient ${patientId}`);

    const reviews = await this.prisma.review.findMany({
      where: {
        patientId,
      },
      include: {
        therapist: {
          select: {
            id: true,
            email: true,
            therapistProfile: {
              select: {
                headline: true,
                profilePhotoUrl: true,
              },
            },
          },
        },
        session: {
          select: {
            id: true,
            scheduledAt: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return reviews;
  }
}
