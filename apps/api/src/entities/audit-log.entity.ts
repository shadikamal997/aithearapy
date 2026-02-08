// ✅ COMPLIANCE AUDIT LOG ENTITY
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm';

export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}

export enum AuditEventType {
  DATA_ACCESS = 'DATA_ACCESS',
  DATA_MODIFICATION = 'DATA_MODIFICATION',
  DATA_PROCESSING = 'DATA_PROCESSING',
  SECURITY_EVENT = 'SECURITY_EVENT',
  DATA_BREACH = 'DATA_BREACH',
  CONSENT_GRANTED = 'CONSENT_GRANTED',
  CONSENT_WITHDRAWN = 'CONSENT_WITHDRAWN',
  RIGHT_TO_ERASURE = 'RIGHT_TO_ERASURE'
}

@Entity('audit_logs')
@Index(['userId', 'createdAt'])
@Index(['eventType', 'createdAt'])
@Index(['severity', 'createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  @Index()
  userId: string;

  @Column({
    type: 'enum',
    enum: AuditEventType,
    name: 'event_type'
  })
  eventType: AuditEventType;

  @Column({
    type: 'enum',
    enum: AuditSeverity,
    default: AuditSeverity.INFO
  })
  severity: AuditSeverity;

  @Column()
  action: string;

  @Column()
  resource: string;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress?: string;

  @Column({ name: 'user_agent', nullable: true, type: 'text' })
  userAgent?: string;

  @Column({ type: 'text', nullable: true })
  details?: string; // Encrypted JSON

  @Column({ name: 'lawful_basis', nullable: true })
  lawfulBasis?: string;

  @Column({ name: 'data_categories', type: 'json', nullable: true })
  dataCategories?: string[];

  @Column({ name: 'retention_period', nullable: true })
  retentionPeriod?: number; // Days

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}