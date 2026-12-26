export default function Publications() {
  return (
    <div className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-3xl px-6 lg:px-8">
        <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Publications
        </h2>
        <p className="mt-3 text-base text-gray-500 mb-14">
          Peer-reviewed and in-progress work across embodied interaction,
          motor neuroscience, AI-augmented rehabilitation, and tangible interfaces.
        </p>

        <div className="space-y-12">
          {/* CHI 2026 — ReTouche (Accepted) */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                ACM CHI 2026 &middot; Accepted
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              ReTouche: Embodied Representations for Self-Directed Piano
              Learning
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong> et al.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Qualitative HCI &middot; Autoethnography &middot; Comparative
              Structured Observation (CSO).
            </p>
            <a
              href="/api/doc/Retouche/CHI2026_ReTouche.pdf"
              target="_blank"
              className="mt-3 inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
            >
              View manuscript
            </a>
          </article>

          {/* DIS 2026 — Tangible Co-Ideation */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                ACM DIS 2026 SDC &middot; Finalist
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Tangible Co-Ideation: Designing Embodied Prompting for Creative
              Thinking with Large Language Models
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Yuqing Lucy Li*, Quincy Kuang*,{" "}
              <strong>Paul-Peter Arslan</strong>*, Xiao Xiao, Hiroshi Ishii.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              * Equal contribution. ACM Designing Interactive Systems 2026 Student Design Competition.
            </p>
            <p className="mt-2 text-sm leading-6 text-gray-500">
              Three families of tangible objects leverage embodiment to structure
              LLM prompting and mitigate information overload during creative
              ideation.
            </p>
            <a
              href="/api/doc/Tangible/tangible_co_ideation_submission.pdf"
              target="_blank"
              className="mt-3 inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
            >
              View submission
            </a>
          </article>

          {/* NeurIPS 2026 Creative AI Track — Light Language Objects */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                NeurIPS 2026 Creative AI Track &middot; Accepted
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Light Language Objects: Ambiguity and Otherness in Embodied AI
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Lilith Yu, Quincy Kuang, Awu Chen,{" "}
              <strong>Paul-Peter Arslan</strong>, Marcelo Coelho.
            </p>
            <p className="mt-2 text-sm leading-6 text-gray-500">
              Three embodied AI lanterns that listen to speech but respond only
              through light, letting people curate a personal visual vocabulary
              while the AI stays perceptibly nonhuman.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <a
                href="/api/doc/LightLanguage/192_Light_Language_Objects_Amb.pdf"
                target="_blank"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View paper
              </a>
              <a
                href="/projects/light-language"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View project page
              </a>
            </div>
          </article>

          {/* Rhythm Karaoke — Accepted at Scientific Reports */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                Scientific Reports (Springer Nature) &middot; Accepted
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              A Novel Method for Rhythmic Imitation of Finger Movements and the
              Effects of Auditory Stimuli and Feedback
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong> et al.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              A stroke-oriented extension is currently submitted to Scientific
              Reports.
            </p>
            <a
              href="/api/doc/RhythmKaraoke/Rhythm Karaoke_22july2025.pdf"
              target="_blank"
              className="mt-3 inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
            >
              View manuscript
            </a>
          </article>

          {/* Tangible Prompting — Demo Award CHI 2026, full paper submitted to CHI 2027 */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                Demo Award at ACM CHI 2026 &middot; Full paper submitted to ACM CHI 2027
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Tangible Prompting: A Physical Vocabulary for Navigating
              Conceptual Spaces in Human-AI Co-Ideation
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Yuqing Lucy Li*, Quincy Kuang*,{" "}
              <strong>Paul-Peter Arslan</strong>*, Xiao Xiao, Hiroshi Ishii.
            </p>
            <p className="mt-1 text-sm text-gray-500">* Equal contribution.</p>
          </article>

          {/* DTR — arXiv preprint */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                arXiv preprint (2612.37014) &middot; Pre-registered
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              One Label to Identify, Not to Supervise: Escaping Majority
              Lock-in in Label-Free Self-Improvement
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong>
            </p>
            <p className="mt-1 text-sm text-gray-500">
              When a model&apos;s majority answer is a systematic mistake,
              label-free training reinforces it. Diagnose-Then-Repair spends
              one label to identify the correct procedure; in a pre-registered
              study it escaped on all 14 cases where the vote stayed wrong.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <a
                href="https://arxiv.org/abs/2612.37014"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View on arXiv
              </a>
              <a
                href="/projects/dtr"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View project page
              </a>
              <a
                href="https://osf.io/6bnz5/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                Data and code
              </a>
              <a
                href="https://osf.io/7e8gw/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                Pre-registration
              </a>
            </div>
          </article>

          {/* Persistent Partners — arXiv preprint, under review */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                arXiv preprint &middot; Under review
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Persistent Partners Raise Prices Among Learning Agents
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong>, Yubin Kim, Xiao Xiao.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Pre-registered randomised experiment: keeping learning pricing
              agents paired with the same partner raises profits and prices,
              even when agents cannot see, and so cannot punish, a rival&apos;s
              price cut.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <a
                href="https://arxiv.org/abs/2609.35402"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View on arXiv
              </a>
              <a
                href="/projects/persistent-partners"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View project page
              </a>
            </div>
          </article>

          {/* FaultLine — arXiv preprint, under review */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                arXiv preprint &middot; Under review
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              FaultLine: Audit Without Verification &mdash; When LLM
              Accountability Layers Relay Rather Than Check
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong>
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Pre-registered study of a six-agent, institutionally partitioned
              LLM pipeline (345,600 requests); an external auditor reading
              filed reports adopts the chain&apos;s own upstream conclusions
              instead of verifying them. Pre-registered on OSF (DOI
              10.17605/OSF.IO/GBR3V).
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <a
                href="https://arxiv.org/abs/2609.07680"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View on arXiv
              </a>
              <a
                href="/api/doc/FaultLine/faultline.pdf"
                target="_blank"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View manuscript
              </a>
              <a
                href="/projects/faultline"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View project page
              </a>
              <a
                href="https://github.com/Polpii/FaultLine"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View code
              </a>
            </div>
          </article>

          {/* PolicyTown — independent research */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                arXiv preprint (2608.06949)
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Does Splitting a Triage Decision Across Agents Hide Bias or Help
              Catch It? A Multi-Agent Simulation Study of LLM-Based Resource
              Allocation Under Audit Capacity Constraints
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong>
            </p>
            <p className="mt-1 text-sm text-gray-500">
              192 episodes (2,304 resolved case pairs) on GPT-4o-mini comparing
              a single-agent control to a nine-agent audited pipeline; audit
              capacity, not agent count, determines whether bias is caught.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <a
                href="https://arxiv.org/abs/2608.06949"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View on arXiv
              </a>
              <a
                href="/projects/policy-town"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View project page
              </a>
              <a
                href="https://github.com/Polpii/policy-town"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View code
              </a>
            </div>
          </article>

          {/* Speech Therapy — arXiv preprint */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                arXiv preprint (2609.08486)
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Enhancing Communication in Speech Therapy: Exploring the
              Cognitive Synergy Between Gesture and Speech
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong>, Xiao Xiao.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              The Rhythm Karaoke interface adapted for speech therapy: finger
              taps control synthesized vocal phrases. Interviews with four therapists and pilot
              sessions with eight children with speech impairments.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <a
                href="https://arxiv.org/abs/2609.08486"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View on arXiv
              </a>
              <a
                href="/projects/rhythm-karaoke"
                className="inline-block text-sm text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900"
              >
                View project page
              </a>
            </div>
          </article>

          {/* HD-EMG + AI */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                IEEE TNSRE &middot; Submitted
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Predicting Continuous Finger Forces from High-Density EMG with AI
              Regression Models
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong> et al.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              224-channel HD-EMG, causal Transformer (FITLight) and GRU (MFTEventGRU) architectures for continuous finger-force decoding.
            </p>
          </article>

          {/* Rhythm Karaoke Stroke — submitted to Scientific Reports */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                Scientific Reports (Springer Nature) &middot; Submitted
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Rhythmic Finger Tapping Performance in Stroke Survivors:
              Effects of Auditory Stimuli and Feedback
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              <strong>Paul-Peter Arslan</strong> et al.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Extension of Rhythm Karaoke to stroke rehabilitation,
              measuring rhythmic finger tapping with the Dextrain Manipulandum.
            </p>
          </article>

          {/* Co-authored — Kinésithérapie Scientifique 2025 */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2025</time>
              <span className="text-gray-500 font-medium">
                Kinésithérapie Scientifique &middot; Published
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Mécanismes sensoriels de la récupération de la dextérité manuelle après AVC : protocole d&apos;une étude de cohorte prospective
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Dziezuk, E., <strong>Arslan, P.-P.</strong>, et al.
            </p>
          </article>

          {/* Co-authored — IEEE Trans Haptics under review */}
          <article className="border-b border-gray-100 pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                IEEE Transactions on Haptics &middot; Under review
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              A novel haptic stimulation device to improve finger movements: a validation and reliability study in healthy subjects
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Dziezuk, E., Badr, L., <strong>Arslan, P.-P.</strong>, et al.
            </p>
            <p className="mt-1 text-sm text-gray-500">Submitted Feb. 2026.</p>
          </article>

          {/* Co-authored — Motor Unit Coherence, submitted to Scientific Reports */}
          <article className="pb-10">
            <div className="flex items-center gap-3 text-xs mb-3">
              <time className="text-gray-400">2026</time>
              <span className="text-gray-500 font-medium">
                Scientific Reports (Springer Nature) &middot; Submitted
              </span>
            </div>
            <h3 className="text-lg font-semibold leading-7 text-gray-900">
              Motor Unit Coherence and Discharge Behavior During Single-Finger Isometric Contractions After Stroke
            </h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Duan, Z., <strong>Arslan, P.-P.</strong>, Plantin, J., Lindberg, P. G., Wang, R.
            </p>
          </article>
        </div>
      </div>
    </div>
  );
}
