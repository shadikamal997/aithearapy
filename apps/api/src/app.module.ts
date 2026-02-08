import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './common/database.module';
import { AgentsModule } from './modules/agents/agents.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { AuthModule } from './modules/auth/auth.module';
import { NotesModule } from './modules/notes/notes.module';
import { ClientsModule } from './modules/clients/clients.module';
import { TherapistsModule } from './modules/therapists/therapists.module';
import { UsersModule } from './modules/users/users.module';
import { AdminModule } from './modules/admin/admin.module';
import { AbuseModule } from './modules/abuse/abuse.module';
import { TopicsModule } from './modules/topics/topics.module';
import { LanguagesModule } from './modules/languages/languages.module';
import { TherapistProfilesModule } from './modules/therapist-profiles/therapist-profiles.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { AvailabilityModule } from './modules/availability/availability.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { RoomsModule } from './modules/rooms/rooms.module';
import { RtcModule } from './modules/rtc/rtc.module';
import { RecordingModule } from './modules/recordings/recording.module';
import { PaymentModule } from './modules/payments/payment.module';
import { SubscriptionModule } from './modules/subscriptions/subscription.module';
import { AISupervisorModule } from './modules/ai-supervisor/ai-supervisor.module';
import { SessionNotesModule } from './modules/session-notes/session-notes.module';
import { AuditModule } from './modules/audit/audit.module';
import { SafetyModule } from './modules/safety/safety.module';
import { QueuesModule } from './modules/queues/queues.module';
import { RegionModule } from './region/region.module';
import { ConsentModule } from './consent/consent.module';
import { KillSwitchModule } from './kill-switch/kill-switch.module';
import { MetricsModule } from './metrics/metrics.module';
import { BetaModule } from './beta/beta.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { RateLimitMiddleware } from './common/middleware/rate-limit.middleware';
import { SecurityMiddleware } from './common/middleware/security.middleware';
import { AccountStatusGuard } from './modules/auth/guards/account-status.guard';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    AdminModule,
    AbuseModule,
    TopicsModule,
    LanguagesModule,
    TherapistProfilesModule,
    // STEP 9: Availability & Bookings
    AvailabilityModule,
    BookingsModule,
    // STEP 10: Rooms
    RoomsModule,
    // STEP 11: RTC Integration
    RtcModule,
    // STEP 12: Recording Metadata & Storage
    RecordingModule,
    // STEP 13: Payment System (10% Commission)
    PaymentModule,
    // STEP 14: Patient-Only Room Access (Subscription + Day Pass)
    SubscriptionModule,
    // STEP 15: AI Supervisor & Multi-Agent Architecture
    AISupervisorModule,
    // STEP 16: AI Clinical Notes Draft Flow (Therapist-Controlled)
    SessionNotesModule,
    ReviewsModule,
    RegionModule,
    ConsentModule,
    KillSwitchModule,
    MetricsModule,
    BetaModule,
    AgentsModule,
    SessionsModule,
    ApprovalsModule,
    NotesModule,
    ClientsModule,
    TherapistsModule,
    AuditModule,
    SafetyModule,
    QueuesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    // Global guards - enforce on all routes
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AccountStatusGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Apply security middleware to all routes
    consumer.apply(SecurityMiddleware).forRoutes('*');
    
    // Apply rate limiting to all routes
    consumer.apply(RateLimitMiddleware).forRoutes('*');
  }
}
