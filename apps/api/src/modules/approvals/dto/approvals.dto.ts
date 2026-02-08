/**
 * Request DTO for approving an AI draft
 * POST /ai-drafts/:id/approve
 */
export class ApproveDraftDto {
  /**
   * Final content (may be edited by therapist)
   */
  finalContent: string;

  /**
   * Whether high-risk content has been explicitly confirmed
   * Required if content is flagged as high-risk
   */
  requireSafetyConfirmation?: boolean;
}

/**
 * Request DTO for rejecting an AI draft
 * POST /ai-drafts/:id/reject
 */
export class RejectDraftDto {
  /**
   * Optional reason for rejection
   */
  reason?: string;
}

/**
 * Response DTO for approval
 */
export class ApprovalResponseDto {
  /**
   * Created session note ID
   */
  noteId: string;

  /**
   * Status (always 'approved')
   */
  status: 'approved';

  /**
   * Approval timestamp
   */
  approvedAt: string;
}

/**
 * Response DTO for rejection
 */
export class RejectionResponseDto {
  /**
   * Status (always 'rejected')
   */
  status: 'rejected';

  /**
   * Rejection timestamp
   */
  rejectedAt: string;

  /**
   * Message
   */
  message: string;
}
