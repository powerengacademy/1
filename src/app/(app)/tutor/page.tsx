import { TutorChat } from '@/modules/tutor/components/tutor-chat';
import { getLearningOverview, loadObjectiveLesson } from '@/modules/learning/data';
import { loadTutorTopicOptions } from '@/modules/tutor/topics';
import { loadTutorQuota } from '@/modules/tutor/quota';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass, classLevelLabel } from '@/modules/catalog';
import { loadLessonAccess } from '@/modules/payments/access';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

/**
 * Tutor route (CLAUDE.md §4). When linked with ?topic=<objectiveId> (e.g. from a
 * lesson's "Ask the Chief"), it resolves the objective so the chat sends the real
 * topicId — which the API route uses to ground + calibrate the tutor in that
 * lesson and the learner's mastery.
 *
 * Otherwise the learner picks any unit in their CURRENT class: the page loads the
 * class's full topic list server-side (QA #4) and passes it to the picker, each
 * option carrying the real topicId so the tutor grounds correctly.
 */
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'The Chief — Your Instructor',
  description: 'Objective-targeted coaching from The Chief, with an offline practice fallback.',
};

export default async function TutorPage({
  searchParams,
}: {
  searchParams?: { topic?: string };
}) {
  // The tutor is part of GUIDED LEARNING and is the heaviest compute. Gate before any
  // loaders: free AND practice-tier users don't get it — only lesson owners (Paper Pass,
  // Class Pass, All-Access). loadLessonAccess excludes the practice tier.
  const profile = await getProfile();
  const course = profile?.targetClass ? await getPublishedCourseByClass(profile.targetClass) : null;
  if (!course || !(await loadLessonAccess(course.id)).hasAccess) {
    return (
      <UpgradeWall
        feature="Your instructor"
        reason="One-on-one coaching from The Chief is part of a guided-learning plan (Paper Pass, Class Pass, or All-Access). Unlock one to study with your instructor."
      />
    );
  }
  const topicId = typeof searchParams?.topic === 'string' ? searchParams.topic : null;
  // Load the linked objective (if any), the class's topic list, the
  // display-only daily quota, and the entitlement-scoped overview (for the
  // Chief's weak-area briefing — he knows what you've been getting wrong).
  const [view, topics, quota, overview] = await Promise.all([
    topicId ? loadObjectiveLesson(topicId) : Promise.resolve(null),
    loadTutorTopicOptions(),
    loadTutorQuota(),
    getLearningOverview(),
  ]);

  // The weakest objectives WITH real signal (mastery touched but below the
  // solid line) — deterministic, from the learner's own answers; the Chief
  // opens the room with them. Never fabricated: no signal → no briefing.
  const weakAreas = overview.path.sections
    .flatMap((s) =>
      s.objectives.map((o) => ({
        topicId: o.objectiveId,
        title: o.title,
        mastery: o.mastery,
        section: s.title ?? null,
      })),
    )
    .filter((o) => o.mastery > 0 && o.mastery < 60)
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 3);

  return (
    <TutorChat
      initialTopicId={view ? topicId : null}
      initialTopicTitle={view?.objective.title ?? null}
      initialTopicSection={view?.objective.sectionTitle ?? null}
      topics={topics}
      roomLabel={classLevelLabel(course.classLevel)}
      initialQuota={quota}
      weakAreas={weakAreas}
    />
  );
}
