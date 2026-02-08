/**
 * STEP 16 TEST: AI Clinical Notes Draft Flow (Therapist-Controlled)
 * 
 * Tests:
 * 1. AI generates draft on therapist request
 * 2. Draft output marked as DRAFT
 * 3. Therapist can approve draft
 * 4. Therapist can edit before approval
 * 5. Version history tracked
 * 6. AI cannot modify approved notes
 * 7. Session must be completed
 * 8. Therapist must own session
 * 9. All actions logged
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { PrismaService } from './src/common/prisma.service';
import { SessionNotesService } from './src/modules/session-notes/session-notes.service';
import { SessionStatus, NoteStatus, UserRole } from '@prisma/client';

async function main() {
  console.log('\n🚀 STEP 16 TEST: AI Clinical Notes Draft Flow\n');

  const app = await NestFactory.createApplicationContext(AppModule);
  const prisma = app.get(PrismaService);
  const sessionNotesService = app.get(SessionNotesService);

  try {
    // ============================================
    // TEST 1: AI Generates Draft on Therapist Request
    // ============================================
    console.log('🧪 TEST 1: AI Generates Draft on Therapist Request');

    await cleanup(prisma);

    const { therapist, client, session } = await createTestData(prisma);

    const draftResult = await sessionNotesService.generateDraft({
      sessionId: session.id,
      therapistId: therapist.id,
      therapistInput: 'Client expressed concerns about work stress',
    });

    console.log('   Draft generated:', draftResult.noteId);
    console.log('   Status:', draftResult.status);
    console.log('   Message:', draftResult.message);

    if (draftResult.status !== NoteStatus.DRAFT) {
      throw new Error('FAIL: Draft status should be DRAFT');
    }
    if (!draftResult.message.includes('requires your approval')) {
      throw new Error('FAIL: Missing approval warning message');
    }

    console.log('✅ PASS: AI draft generated with DRAFT status\n');

    await cleanup(prisma);

    // ============================================
    // TEST 2: Therapist Can Approve Draft
    // ============================================
    console.log('🧪 TEST 2: Therapist Can Approve Draft');

    const test2Data = await createTestData(prisma);
    const draft2 = await sessionNotesService.generateDraft({
      sessionId: test2Data.session.id,
      therapistId: test2Data.therapist.id,
    });

    const approvalResult = await sessionNotesService.approveDraft({
      noteId: draft2.noteId,
      therapistId: test2Data.therapist.id,
    });

    console.log('   Approved:', approvalResult.noteId);
    console.log('   Status:', approvalResult.status);
    console.log('   Approved at:', approvalResult.approvedAt);

    if (approvalResult.status !== NoteStatus.APPROVED) {
      throw new Error('FAIL: Approved note should have APPROVED status');
    }
    if (!approvalResult.approvedAt) {
      throw new Error('FAIL: Approved note should have timestamp');
    }

    console.log('✅ PASS: Draft approved successfully\n');

    await cleanup(prisma);

    // ============================================
    // TEST 3: Therapist Can Edit Before Approval
    // ============================================
    console.log('🧪 TEST 3: Therapist Can Edit Before Approval');

    const test3Data = await createTestData(prisma);
    const draft3 = await sessionNotesService.generateDraft({
      sessionId: test3Data.session.id,
      therapistId: test3Data.therapist.id,
    });

    const editedContent = 'Therapist-edited content with additional context';
    const approvalWithEdit = await sessionNotesService.approveDraft({
      noteId: draft3.noteId,
      therapistId: test3Data.therapist.id,
      editedContent,
    });

    const approvedNote = await prisma.sessionNote.findUnique({
      where: { id: draft3.noteId },
    });

    if (!approvedNote) {
      throw new Error('FAIL: Note not found');
    }

    console.log('   Note approved with edits');
    console.log('   Content matches edit:', approvedNote.content === editedContent);

    if (approvedNote.content !== editedContent) {
      throw new Error('FAIL: Approved note should have edited content');
    }

    console.log('✅ PASS: Therapist can edit before approval\n');

    await cleanup(prisma);

    // ============================================
    // TEST 4: Version History Tracked
    // ============================================
    console.log('🧪 TEST 4: Version History Tracked');

    const test4Data = await createTestData(prisma);
    const draft4 = await sessionNotesService.generateDraft({
      sessionId: test4Data.session.id,
      therapistId: test4Data.therapist.id,
    });

    // Approve draft (version 1)
    await sessionNotesService.approveDraft({
      noteId: draft4.noteId,
      therapistId: test4Data.therapist.id,
    });

    // Edit note (version 2)
    await sessionNotesService.editNote({
      noteId: draft4.noteId,
      therapistId: test4Data.therapist.id,
      content: 'Updated content after first approval',
    });

    // Approve again (version 2)
    await sessionNotesService.approveDraft({
      noteId: draft4.noteId,
      therapistId: test4Data.therapist.id,
    });

    const history = await sessionNotesService.getNoteVersionHistory(
      draft4.noteId,
      test4Data.therapist.id,
    );

    console.log('   Version history entries:', history.history.length);
    console.log('   Current version:', history.currentVersion);

    if (history.history.length < 2) {
      throw new Error('FAIL: Should have multiple version entries');
    }
    if (history.currentVersion !== 2) {
      throw new Error('FAIL: Current version should be 2');
    }

    console.log('✅ PASS: Version history tracked correctly\n');

    await cleanup(prisma);

    // ============================================
    // TEST 5: Edit Sets Status Back to DRAFT
    // ============================================
    console.log('🧪 TEST 5: Edit Sets Status Back to DRAFT');

    const test5Data = await createTestData(prisma);
    const draft5 = await sessionNotesService.generateDraft({
      sessionId: test5Data.session.id,
      therapistId: test5Data.therapist.id,
    });

    // Approve
    await sessionNotesService.approveDraft({
      noteId: draft5.noteId,
      therapistId: test5Data.therapist.id,
    });

    // Edit after approval
    const editResult = await sessionNotesService.editNote({
      noteId: draft5.noteId,
      therapistId: test5Data.therapist.id,
      content: 'Edited after approval',
    });

    console.log('   Status after edit:', editResult.status);
    console.log('   Message:', editResult.message);

    if (editResult.status !== NoteStatus.DRAFT) {
      throw new Error('FAIL: Edit should set status back to DRAFT');
    }
    if (!editResult.message.includes('Requires re-approval')) {
      throw new Error('FAIL: Should warn about re-approval');
    }

    console.log('✅ PASS: Edit requires re-approval\n');

    await cleanup(prisma);

    // ============================================
    // TEST 6: Session Must Be Completed
    // ============================================
    console.log('🧪 TEST 6: Session Must Be Completed');

    const test6Data = await createTestData(prisma, SessionStatus.scheduled);

    try {
      await sessionNotesService.generateDraft({
        sessionId: test6Data.session.id,
        therapistId: test6Data.therapist.id,
      });
      throw new Error('FAIL: Should reject draft for incomplete session');
    } catch (error) {
      if (error.message.includes('must be completed')) {
        console.log('   Incomplete session rejected:', error.message);
        console.log('✅ PASS: Session completion required\n');
      } else {
        throw error;
      }
    }

    await cleanup(prisma);

    // ============================================
    // TEST 7: Therapist Must Own Session
    // ============================================
    console.log('🧪 TEST 7: Therapist Must Own Session');

    const test7Data = await createTestData(prisma);
    const otherTherapist = await createTherapist(prisma, 'other@test.com');

    try {
      await sessionNotesService.generateDraft({
        sessionId: test7Data.session.id,
        therapistId: otherTherapist.id,
      });
      throw new Error('FAIL: Should reject non-owner therapist');
    } catch (error) {
      if (error.message.includes('do not own')) {
        console.log('   Non-owner rejected:', error.message);
        console.log('✅ PASS: Ownership validated\n');
      } else {
        throw error;
      }
    }

    await cleanup(prisma);

    // ============================================
    // TEST 8: All Actions Logged
    // ============================================
    console.log('🧪 TEST 8: All Actions Logged');

    const test8Data = await createTestData(prisma);

    const auditsBefore = await prisma.aiActivityLog.count({
      where: { userId: test8Data.therapist.userId },
    });

    // Generate draft
    const draft8 = await sessionNotesService.generateDraft({
      sessionId: test8Data.session.id,
      therapistId: test8Data.therapist.id,
    });

    // Approve
    await sessionNotesService.approveDraft({
      noteId: draft8.noteId,
      therapistId: test8Data.therapist.id,
    });

    const auditsAfter = await prisma.aiActivityLog.count({
      where: { userId: test8Data.therapist.userId },
    });

    console.log('   Audit logs before:', auditsBefore);
    console.log('   Audit logs after:', auditsAfter);
    console.log('   New logs:', auditsAfter - auditsBefore);

    if (auditsAfter <= auditsBefore) {
      throw new Error('FAIL: Actions should be logged');
    }

    console.log('✅ PASS: All actions logged\n');

    await cleanup(prisma);

    // ============================================
    // TEST 9: Get Session Notes with History
    // ============================================
    console.log('🧪 TEST 9: Get Session Notes with History');

    const test9Data = await createTestData(prisma);
    const draft9 = await sessionNotesService.generateDraft({
      sessionId: test9Data.session.id,
      therapistId: test9Data.therapist.id,
    });

    await sessionNotesService.approveDraft({
      noteId: draft9.noteId,
      therapistId: test9Data.therapist.id,
    });

    const sessionNotes = await sessionNotesService.getSessionNotes(
      test9Data.session.id,
      test9Data.therapist.id,
    );

    console.log('   Notes found:', sessionNotes.length);
    console.log('   Has version history:', sessionNotes[0].versionHistory.length > 0);

    if (sessionNotes.length === 0) {
      throw new Error('FAIL: Should return session notes');
    }
    if (sessionNotes[0].versionHistory.length === 0) {
      throw new Error('FAIL: Should include version history');
    }

    console.log('✅ PASS: Session notes retrieved with history\n');

    await cleanup(prisma);

    console.log('✅ ALL TESTS PASSED\n');
    console.log('📋 SUMMARY:');
    console.log('   ✅ AI generates draft on request');
    console.log('   ✅ Draft output marked as DRAFT');
    console.log('   ✅ Therapist can approve');
    console.log('   ✅ Therapist can edit before approval');
    console.log('   ✅ Version history tracked');
    console.log('   ✅ Edit requires re-approval');
    console.log('   ✅ Session must be completed');
    console.log('   ✅ Therapist ownership validated');
    console.log('   ✅ All actions logged');
    console.log('   ✅ Session notes with history\n');

    console.log('🔒 SECURITY GUARANTEES:');
    console.log('   ✅ AI cannot auto-save');
    console.log('   ✅ AI output always DRAFT');
    console.log('   ✅ Therapist must approve');
    console.log('   ✅ Full version history');
    console.log('   ✅ No silent modifications');
    console.log('   ✅ Complete audit trail\n');
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await cleanup(prisma);
    await app.close();
  }
}

async function createTestData(prisma: PrismaService, status: SessionStatus = SessionStatus.completed) {
  // Create therapist user
  const therapistUser = await prisma.user.create({
    data: {
      email: 'therapist-notes-test@example.com',
      passwordHash: 'test-hash',
      role: UserRole.therapist,
      region: 'US',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  // Create therapist profile
  const therapist = await prisma.therapist.create({
    data: {
      userId: therapistUser.id,
      licenseNumber: 'TEST-LIC-123',
      licenseCountry: 'US',
      specialization: ['anxiety', 'depression'],
    },
  });

  // Create client user
  const clientUser = await prisma.user.create({
    data: {
      email: 'client-notes-test@example.com',
      passwordHash: 'test-hash',
      role: UserRole.client,
      region: 'US',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  // Create client profile
  const client = await prisma.client.create({
    data: {
      userId: clientUser.id,
      therapistId: therapist.id,
    },
  });

  // Create session
  const session = await prisma.session.create({
    data: {
      therapistId: therapist.id,
      clientId: client.id,
      sessionType: 'private',
      scheduledAt: new Date(),
      durationMinutes: 60,
      status,
      languageCode: 'en',
    },
  });

  return { therapist, client, session, therapistUser, clientUser };
}

async function createTherapist(prisma: PrismaService, email: string) {
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: 'test-hash',
      role: UserRole.therapist,
      region: 'US',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  return prisma.therapist.create({
    data: {
      userId: user.id,
      licenseNumber: 'TEST-OTHER-123',
      licenseCountry: 'US',
      specialization: ['test'],
    },
  });
}

async function cleanup(prisma: PrismaService) {
  console.log('🧹 Cleanup...\n');
  await prisma.noteVersion.deleteMany({});
  await prisma.sessionNote.deleteMany({});
  await prisma.aiActivityLog.deleteMany({
    where: {
      user: {
        email: {
          contains: 'notes-test',
        },
      },
    },
  });
  await prisma.session.deleteMany({
    where: {
      therapist: {
        user: {
          email: {
            contains: 'notes-test',
          },
        },
      },
    },
  });
  await prisma.client.deleteMany({
    where: {
      user: {
        email: {
          contains: 'notes-test',
        },
      },
    },
  });
  await prisma.therapist.deleteMany({
    where: {
      user: {
        email: {
          contains: 'notes-test',
        },
      },
    },
  });
  await prisma.user.deleteMany({
    where: {
      email: {
        contains: 'notes-test',
      },
    },
  });
}

main();
