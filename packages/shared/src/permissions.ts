/**
 * Granular permissions for role-based access control
 */
export enum Permission {
  // User management
  CREATE_USER = 'create:user',
  READ_USER = 'read:user',
  UPDATE_USER = 'update:user',
  DELETE_USER = 'delete:user',
  
  // Session management
  CREATE_SESSION = 'create:session',
  READ_SESSION = 'read:session',
  UPDATE_SESSION = 'update:session',
  CANCEL_SESSION = 'cancel:session',
  
  // Notes and documentation
  CREATE_NOTE = 'create:note',
  READ_NOTE = 'read:note',
  UPDATE_NOTE = 'update:note',
  DELETE_NOTE = 'delete:note',
  
  // AI agent control
  ENABLE_AI_AGENT = 'enable:ai_agent',
  CONFIGURE_AI_AGENT = 'configure:ai_agent',
  APPROVE_AI_ACTION = 'approve:ai_action',
  OVERRIDE_AI_DECISION = 'override:ai_decision',
  
  // Audit and compliance
  VIEW_AUDIT_LOG = 'view:audit_log',
  EXPORT_DATA = 'export:data',
  MANAGE_CONSENT = 'manage:consent',
  
  // Administration
  MANAGE_SETTINGS = 'manage:settings',
  MANAGE_REGIONS = 'manage:regions',
  MANAGE_FEATURES = 'manage:features'
}

/**
 * Role-permission mapping
 */
export const RolePermissions: Record<string, Permission[]> = {
  admin: Object.values(Permission),
  
  therapist: [
    Permission.READ_USER,
    Permission.CREATE_SESSION,
    Permission.READ_SESSION,
    Permission.UPDATE_SESSION,
    Permission.CANCEL_SESSION,
    Permission.CREATE_NOTE,
    Permission.READ_NOTE,
    Permission.UPDATE_NOTE,
    Permission.ENABLE_AI_AGENT,
    Permission.APPROVE_AI_ACTION,
    Permission.MANAGE_CONSENT
  ],
  
  client: [
    Permission.READ_USER,
    Permission.READ_SESSION,
    Permission.READ_NOTE,
    Permission.MANAGE_CONSENT
  ],
  
  supervisor: [
    Permission.READ_USER,
    Permission.READ_SESSION,
    Permission.READ_NOTE,
    Permission.APPROVE_AI_ACTION,
    Permission.OVERRIDE_AI_DECISION,
    Permission.VIEW_AUDIT_LOG
  ],
  
  support: [
    Permission.READ_USER,
    Permission.READ_SESSION,
    Permission.VIEW_AUDIT_LOG
  ]
};
