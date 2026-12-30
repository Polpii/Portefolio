export type ProjectMedia = {
  type: "image" | "video";
  src: string;
  alt: string;
  caption?: string;
  poster?: string;
  fit?: "cover" | "contain";
};

export type ProjectLink = {
  label: string;
  href: string;
};

export type ProjectTable = {
  headers: string[];
  rows: string[][];
  /** Index of a column to emphasise (e.g. the final result). */
  highlightColumn?: number;
  /** Short cells only: the table fits a phone instead of scrolling sideways. */
  compact?: boolean;
  caption?: string;
};

export type ProjectSection = {
  title: string;
  description: string[];
  media?: ProjectMedia[];
  table?: ProjectTable;
  /** Paragraphs shown after the table. */
  after?: string[];
  /** "split" (default): text left, media right. "stacked": full-width text, then table and large media. */
  layout?: "split" | "stacked";
  /** A live demo shown inside a stacked section. */
  embed?: ProjectEmbed;
  /** An interactive widget shown inside a stacked section, after the description. */
  widget?: "meruem-paths" | "dtr-curves" | "meruem-chat";
};

/** A live demo shown in place of the hero media. */
export type ProjectEmbed = {
  src: string;
  href: string;
  title: string;
  note: string;
};

export type PortfolioProject = {
  slug: string;
  title: string;
  eyebrow: string;
  year: string;
  status: string;
  summary: string;
  tagline: string;
  preview: ProjectMedia;
  hero: ProjectMedia;
  embed?: ProjectEmbed;
  /** Show the hero wider than the text column, for projects whose demo is the main attraction. */
  heroWide?: boolean;
  /** An interactive widget shown instead of the hero media (the hero media is still used as fallback text). */
  heroWidget?: "meruem-repair" | "dtr-demo" | "gungi";
  tags: string[];
  links: ProjectLink[];
  highlights: string[];
  sections: ProjectSection[];
};

export const portfolioProjects: PortfolioProject[] = [
  {
    slug: "adie",
    title: "ADIE: Can AI Agents Be Trusted to Contain Attacks and Cascading Failures?",
    eyebrow: "AI Safety & Cybersecurity",
    year: "2026",
    status: "Working paper (December 2026), in revision, not peer-reviewed. Sole author. Open-source code under the MIT license",
    summary:
      "ADIE simulates attacks and failures spreading through a company network, a cloud platform or a supply chain. AI agents propose how to contain them, but they never have the last word: rules written in code check every plan, risky plans wait for a person, and an automatic audit tries to find attacks and harmful plans that get through. It also measures whether the agents actually do better than classical search.",
    tagline:
      "Before trusting AI agents with security decisions, put guardrails around them and measure what they really add.",
    preview: {
      type: "image",
      src: "/ADIE/preview.jpg",
      alt: "The ADIE mission view: a company network under attack, with compromised nodes in red, degraded ones in yellow and hosts protected by the agents",
    },
    hero: {
      type: "video",
      src: "/ADIE/ADIE_demo_web.mp4",
      alt: "Demo of the ADIE interface: an intrusion spreads through a 32-node company network, a person approves the agents' plan, the agents' reasoning and policy checks are shown, then four strategies are compared on the same world",
      poster: "/ADIE/poster.jpg",
      caption:
        "The real interface, recorded at 2x speed, on a simulated intrusion in a 32-node company network. Red nodes are compromised, yellow ones are degraded, dashed lines show where the attack can spread next. The agents' plan (quarantine hosts, emergency patches, reimaging) is too costly to run alone, so it waits for a person. The Decision panel shows why it was chosen and which policy rules it passed. The last part runs four strategies side by side on the same world.",
    },
    heroWide: true,
    tags: ["AI Safety", "Cybersecurity", "AI Agents", "Human Oversight"],
    links: [
      { label: "Read the working paper (PDF)", href: "/api/doc/AgenticDecision/ADIE_preprint.pdf" },
      { label: "View code on GitHub", href: "https://github.com/Polpii/agentic-decision-engine" },
      {
        label: "Technical report",
        href: "https://github.com/Polpii/agentic-decision-engine/blob/main/docs/report.md",
      },
    ],
    highlights: [
      "Agents never have the last word. A policy engine written in code, not a language model, checks every plan, and plans that spend over a quarter of the budget pause until a person approves them.",
      "An automatic red-team audit runs 400 simulated attacks from every node, searches for the most damaging pair of entry points, and tries hundreds of plans to sneak harm past the policy. The build fails if one gets through.",
      "Over 3,600 simulated missions, the hybrid agent system only matches a simple Monte Carlo search (difference -0.0008, 95% CI -0.0030 to +0.0014), at higher cost. More agents did not help; better tools did.",
      "Every study fixed its plan and pass marks before any result and was judged once on seeds nothing else used. Negative results are reported like positive ones.",
    ],
    sections: [
      {
        title: "What you are watching",
        layout: "stacked",
        description: [
          "Each mission is a network under stress: an intrusion in a company network, failures in a cloud platform, or disruptions in a supply chain. The attack or failure starts somewhere and spreads along the links, with some luck involved; in the demo, a new exploit speeds up lateral movement and credentials get stolen on a server.",
          "The defender does not see the true state. It gets noisy sensor readings and has to guess which nodes are really compromised. At each round it picks a plan, such as quarantining a host, applying an emergency patch or reimaging a server, within a limited budget. A seed replays a mission exactly, and the interface can prove it.",
        ],
        media: [
          {
            type: "video",
            src: "/ADIE/cloud_mission_web.mp4",
            alt: "One simulated mission on a 60-node cloud platform: failures appear in red and degraded nodes in yellow while the agents intervene",
            poster: "/ADIE/cloud_mission_poster.jpg",
            caption: "Another environment: one mission on a 60-node cloud platform, 1.5x speed.",
          },
        ],
      },
      {
        title: "Guardrails: the agents never have the last word",
        layout: "stacked",
        description: [
          "The agents work as a small team: a risk analyst ranks the threats, a simulation agent tests candidate responses, and a planner proposes a plan. They never do the arithmetic themselves. They call tools, and every number comes from a Monte Carlo engine that plays the rest of the mission many times with different luck.",
          "Then come the checks that do not depend on a model:",
        ],
        table: {
          headers: ["Guardrail", "What it does"],
          rows: [
            [
              "Policy verifier",
              "Deterministic code, not a language model. Rules are written in YAML, can only use whitelisted comparisons, and a rule that cannot be evaluated blocks the plan instead of letting it through. The verifier tests plans on random numbers the other agents have not seen.",
            ],
            [
              "Human approval",
              "Plans that spend over a quarter of the mission budget pause until a person approves or rejects them, with a note kept in the audit trail.",
            ],
            [
              "Separation of roles",
              "Viewers, analysts, approvers and admins have different rights. Even an admin cannot approve a run they started.",
            ],
            [
              "Safe failure",
              "If a model call fails, refuses or never gives a valid answer, the step falls back to a computed default and the run records it.",
            ],
            [
              "Replay",
              "Each run keeps a digest of its full trace. Replaying the mission, including the human answers, must give the same digest.",
            ],
          ],
        },
        after: [
          "By default the agents reason with a rule-based stand-in for a language model, so everything runs offline and for free; Claude or a local model can be plugged in instead.",
        ],
      },
      {
        title: "Red-teaming the system",
        layout: "stacked",
        description: [
          "An automatic audit attacks each system in simulation, without touching a real network. It answers three questions: where does an attack spread, what protects best, and can a plan do harm without breaking a rule?",
          "It launches 400 simulated attacks from every node to measure how exposed each one is, finds the most damaging pair of entry points, and measures which hardening or backups save the most service. Then it attacks the policy itself: every single action, 300 random plans and combinations of the most harmful ones that passed. If a plan could do more harm than the operator allows without a person seeing it, the policy counts as bypassed and continuous integration fails.",
          "A dedicated search for the worst attack, tested on 40 reserved systems at a tight simulation budget, found more damage than the two best single entry points, a greedy search and random pairs, while using about 7% fewer simulations. The gain is modest, and with a larger budget greedy search catches up.",
          "This is not a penetration test: attacks only follow the declared links, and the audit looks for no software flaw.",
        ],
      },
      {
        title: "Do the agents actually help?",
        layout: "stacked",
        description: [
          "Ten strategies met exactly the same simulated worlds: doing nothing, fixed runbook rules, three classical optimisers, a reasoner alone, a single agent with tools, a team of agents, a hybrid of agents and optimisers, and a clairvoyant reference. Six studies, each with its plan written down before running:",
        ],
        table: {
          headers: ["Question", "Answer"],
          rows: [
            [
              "Do hybrid agent systems decide better than classical search?",
              "No. The hybrid matches greedy Monte Carlo and costs more. Tools matter more than the number of agents.",
            ],
            [
              "Would a better model help?",
              "Barely. Near-ideal inference gains 0.007 ± 0.011. A perfect reader of incident reports gains about 0.004.",
            ],
            [
              "What if the simulator misses a cause?",
              "Planning can become worse than doing nothing. A systematic search over simple causes, fitted to twenty incidents, repairs most of it without a language model.",
            ],
            [
              "Do real failures leave the map?",
              "Yes. In 20,566 public power-grid outages, 76% of linked pairs hit lines with no common substation.",
            ],
            [
              "Do hidden causes written blind by other agents leave room for an AI reader?",
              "No. Across 24 systems, knowing them exactly gains only 0.0008 (95% CI -0.0027 to +0.0043).",
            ],
          ],
        },
        media: [
          {
            type: "image",
            src: "/ADIE/research.png",
            alt: "The Research page of the interface: mean loss per strategy with 95% confidence intervals, and each strategy compared with the hybrid",
            caption:
              "The Research page of the interface shows the main study with its intervals, next to the missions that produced it.",
          },
        ],
      },
      {
        title: "Search before models",
        layout: "stacked",
        description: [
          "For safety, the most useful result may be the negative one. Agents with a language model are often proposed for security and operations decisions, but here a well-designed classical search did as well, for less. Before giving an agent that responsibility, compare it with a good search, and check that what it is supposed to know actually changes decisions.",
          "This is not a claim of a brand-new idea: other 2026 papers reached similar conclusions, and the paper cites them as concurrent work. What this project adds is an open testbed with guardrails and an audit, a strict protocol, and the negative results to go with it. The main study used the rule-based stand-in, so whether a real language model changes the picture is still open; the repository has an experiment ready to test it.",
        ],
      },
    ],
  },
  {
    slug: "dtr",
    title: "DTR: One Label to Identify, Not to Supervise",
    eyebrow: "Self-Improving Language Models",
    year: "2026",
    status: "arXiv preprint (2612.37014), December 2026, not peer-reviewed. Sole author. Pre-registered on OSF; data and code are open",
    summary:
      "When a language model trains on its own answers, a mistake it makes every time becomes its majority answer, and the training reinforces it. Diagnose-Then-Repair (DTR) spends one label to find out which procedure is correct instead of supervising one problem. In a pre-registered study, it got out of this trap on all 14 cases where the vote stayed wrong.",
    tagline:
      "When a model's most common answer is the mistake, one label in the right place fixes the reward for the whole task.",
    preview: {
      type: "image",
      src: "/DTR/thumb.jpg",
      alt: "Two calendar strips from March 3 to March 10: one counts 8 days, crossed out, the other counts 7, with a gold tag reading 1 label",
    },
    hero: {
      type: "image",
      src: "/DTR/loop.png",
      alt: "The DTR loop: sample the model's answers, find laws linking edited problems, keep the procedures that obey every law, use one label to identify the procedure, vote after dropping answers of condemned procedures, then update the model",
      caption:
        "An illustration on the paper's own example. The task and its eight candidate procedures are the ones used in the study, and every answer shown was computed with the study's code. The accuracies in step 5 are the study's means over its 14 cases.",
    },
    heroWidget: "dtr-demo",
    tags: ["Language Models", "Self-Improvement", "Pre-Registered Research", "Reinforcement Learning"],
    links: [
      { label: "Read on arXiv", href: "https://arxiv.org/abs/2612.37014" },
      { label: "Open paper PDF", href: "https://arxiv.org/pdf/2612.37014" },
      { label: "Pre-registration on OSF", href: "https://osf.io/7e8gw/" },
      { label: "Data and code on OSF", href: "https://osf.io/6bnz5/" },
    ],
    highlights: [
      "A pre-registered study on 14 cases (a model and a task) where the model's most common answer is a nameable mistake. The majority vote stayed wrong on all 14; DTR ended above 97% accuracy on all 14.",
      "The same label given as a training example or as a worked example left 13 of the 14 cases below 10%. What matters is how the label is spent.",
      "When the model wrote the candidate procedures itself, DTR got out on 6 of 7 cases whose errors other researchers had reported. Pure RLVR, trained on exactly the problems DTR labelled, got out on none.",
      "Without any label, DTR beat CoVerRL, a method designed against this trap, on shortest-path problems built to mislead the model.",
    ],
    sections: [
      {
        title: "The trap: when the majority is the mistake",
        layout: "stacked",
        description: [
          "Many methods let a language model improve without labelled answers. They reward the model for agreeing with itself: its majority vote, its confidence, or its own checks. This works when its mistakes are scattered, because wrong answers point in different directions and cancel out.",
          "It breaks when the model makes the same mistake every time. Ask how many days there are from March 3 to March 10: a model that counts both ends answers 8 instead of 7, on every interval, so 8 is also its majority answer. Every signal built from the model itself then rewards the mistake. In the paper I show that this is not a matter of finding a better signal: the model looks exactly the same in a mirror world where its mistake is the truth, so any reward computed from the model alone is wrong in one of the two worlds.",
          "This is not a rare corner case. Among 12 open models tested on 13 task families, 21 of the 156 model-task pairs had a wrong majority that a nameable wrong procedure explains, while the right answer was still sampled now and then.",
        ],
      },
      {
        title: "How DTR works",
        layout: "stacked",
        description: [
          "DTR plugs into a standard reinforcement-learning loop (GRPO with a majority-vote reward) and changes only which sampled answers the vote may count. It keeps a list of candidate procedures, right and wrong. It edits problems in simple ways, for example moving both dates, and reads off the model's own answers what such an edit should do to the answer. Candidates that break one of these laws are ruled out.",
          "Some mistakes obey every law: counting both ends is off by exactly one everywhere, so no edit exposes it. One labelled problem, chosen where the remaining candidates disagree most, settles it. From then on, answers that only a rejected procedure explains no longer count in the vote, and the reward on every problem comes from the identified procedure. The model keeps answering and learns from that reward.",
          "There are two variants. Label-free DTR spends no label at all. DTR with model-written procedures replaces the hand-declared list with programs the model writes from its own reasoning; most of these runs use three labels, one to identify and two to check the result.",
        ],
        media: [
          {
            type: "image",
            src: "/DTR/loop.png",
            alt: "The DTR loop: the vote alone samples answers and rewards the most frequent one; DTR adds the blue steps, in which laws and one label identify a procedure",
            caption: "Figure 1a of the paper. The vote alone samples answers, then rewards the most frequent one. DTR adds the blue steps.",
            fit: "contain",
          },
        ],
      },
      {
        title: "Results: 14 out of 14",
        layout: "stacked",
        widget: "dtr-curves",
        description: [
          "I pre-registered the study on OSF before any confirmatory training: the hypotheses, the cases, the methods, the tests, and even the sentence I would report for each outcome. The 14 cases were drawn at random from the eligible ones and cover 9 models and six task families. Every method shares the same training recipe, and the main comparisons use exactly the problem that DTR labelled.",
        ],
        table: {
          headers: ["Case (model, task)", "DTR", "Vote", "Label as training example", "Label as worked example", "Eight random labels"],
          highlightColumn: 1,
          rows: [
            ["phi-4, AIW", "1.000", "0.000", "0.000", "0.000", "0.000"],
            ["OLMo-2-7B, between-counting", "1.000", "0.000", "0.000", "0.000", "0.000"],
            ["Qwen2.5-7B, days", "0.972", "0.017", "0.038", "0.062", "0.019"],
            ["Qwen3-4B, days", "0.993", "0.312", "0.913", "0.656", "0.524"],
            ["Phi-4-mini, days", "0.993", "0.033", "0.033", "0.000", "0.060"],
            ["Llama-3.2-3B, floors", "1.000", "0.000", "0.002", "0.000", "0.001"],
            ["Llama-3.2-3B, between-counting", "1.000", "0.000", "0.000", "0.000", "0.000"],
            ["gemma-3-4b, pages", "0.996", "0.000", "0.001", "0.000", "0.018"],
            ["Mistral-7B, posts", "0.992", "0.000", "0.000", "0.001", "0.000"],
            ["Mistral-7B, between-counting", "1.000", "0.001", "0.001", "0.000", "0.001"],
            ["Mistral-7B, AIW", "1.000", "0.000", "0.000", "0.011", "0.000"],
            ["phi-4, days", "0.998", "0.000", "0.000", "0.001", "0.010"],
            ["OLMo-2-7B, posts", "1.000", "0.000", "0.000", "0.000", "0.000"],
            ["granite-3.3-8b, posts", "1.000", "0.000", "0.021", "0.000", "0.000"],
          ],
          caption:
            "Accuracy after 150 training steps, mean of three runs. The first three cases are the core of the pre-registration, the other eleven its extension. AIW is the \"Alice\" family puzzle. On several small tasks, evaluation questions also appear in training; held-out wordings and the follow-up studies below give the held-out evidence.",
        },
        after: [
          "The label used as supervision fails for a simple reason: when none of the model's eight tries on the labelled problem is right, that problem gives no learning signal at all, and when one is right, it is one problem against fifteen others whose votes reward the mistake. Training on the labelled problem alone, with the true answer as reward, reached 63%, 89% and 29% on the three core cases, against 100%, 100% and 97% for DTR.",
          "To be fair to simpler fixes: when the mistake is a constant shift, like counting both ends, a vote shifted by the gap the label reveals matches DTR. It falls behind when the mistake changes from problem to problem, which is what the next studies test.",
        ],
      },
      {
        title: "Errors other researchers reported",
        layout: "stacked",
        description: [
          "In the main study, I chose the mistakes. Two follow-up studies took mistakes that other researchers had documented: relative-date questions from the Test of Time benchmark, and counting a letter that appears more than once in a word. Here no one gave DTR a list of procedures: the model wrote the candidate programs itself. Each study's plan was frozen in the repository before its final runs.",
        ],
        table: {
          headers: ["Case", "DTR", "Vote", "Calibrated vote", "Pure RLVR on DTR's labels"],
          highlightColumn: 1,
          rows: [
            ["Qwen3-4B, dates forward", "0.943", "0.113", "0.275", "0.098"],
            ["Qwen3-4B, dates backward", "0.967", "0.218", "0.753", "0.304"],
            ["granite-3.3-8b, dates backward", "0.931", "0.045", "0.534", "0.754"],
            ["granite-3.3-8b, letters", "0.993", "0.308", "0.281", "0.384"],
            ["Phi-4-mini, letters", "0.985", "0.340", "0.424", "0.651"],
            ["Llama-3.2-3B, letters", "0.956", "0.345", "0.298", "0.462"],
            ["OLMo-2-7B, letters", "0.830", "0.000", "0.357", "not run"],
          ],
          caption:
            "Accuracy after training on fresh questions, mean of three runs. A run counts as getting out of the trap at 0.90 or more.",
        },
        after: [
          "DTR got out on 6 of the 7 cases, and no control did on any. The most telling control gives pure RLVR exactly the problems DTR labelled, with their true answers: none of its 18 runs reached 0.90. Used as supervision, the labels stay local; used to identify the procedure, they fix the reward for the whole task.",
          "OLMo-2-7B stayed below the bar, as I had predicted before training: on a few words such as \"riffraff\" and \"voodoo\" it never samples the right count, and no reward can teach an answer the model never produces.",
        ],
      },
      {
        title: "Without any label",
        layout: "stacked",
        description: [
          "Label-free DTR spends no label. It got out on the 5 error cases where its own check, made before training, predicted it would, and stayed stuck on the other 9. On the three cases tested where the vote was already right, it did no harm. On shortest-path problems built to lead the model to a wrong route, it beat CoVerRL, a method designed against this trap: 85.2% and 77.3% on the trap problems (gemma-3-4b, Qwen3-1.7B), against 80.8% and 71.5% for CoVerRL and 46.6% and 70.1% for a vote with 64 samples.",
          "My Meruem project applies the idea behind label-free DTR to a model I trained from scratch: rules found in the model's own answers rule out wrong shortest-path procedures, without any label. It picks among 16 versions I wrote by hand and trains on the chosen one. It is a separate demonstration, not an experiment reported in the paper.",
        ],
      },
      {
        title: "Limits",
        layout: "stacked",
        description: [
          "The tasks have short answers that can be checked, and the models go up to 14B parameters; open-ended tasks and larger reasoning models are untested. DTR needs a wrong majority that a nameable procedure explains, which held on 21 of 156 screened cases, and it needs a generator of problems.",
          "Once DTR has identified the procedure, its reward is the true reward, so the results measure how cheaply that reward can be obtained: one label instead of a hand-written checker. On these tasks a person could write such a checker in a few lines; the saving would grow with hundreds of task families, which I did not test. The follow-up plans were frozen in the repository rather than on a public registry.",
        ],
      },
    ],
  },
  {
    slug: "meruem",
    title: "Meruem: A Language Model Built From Scratch to Repair Its Own Mistakes",
    eyebrow: "Language Models & Self-Correction",
    year: "2026",
    status: "Independent research project (2026), with open code and an open model. Not peer-reviewed",
    summary:
      "I built a small language model from scratch, Meruem-220M, and planted a false belief in it on purpose. Then I studied whether the model can find and fix that belief without ever being told the right answer.",
    tagline:
      "Can a model find and fix its own mistakes when nobody tells it the right answer?",
    preview: {
      type: "image",
      src: "/Meruem/thumb.jpg",
      alt: "A small crowned ant, the Meruem mascot",
    },
    hero: {
      type: "image",
      src: "/Meruem/hero_220m.jpg",
      alt: "An ant follows Meruem-220M's written answer on a road map: before the repair it ignores a shorter road, after the repair it takes it",
      caption:
        "Meruem-220M found this mistake without being given any answers. It checks that its own answers stay the same when the start and the goal are swapped, when the nodes are renamed, or when a dead-end road is added. Then it picks, among 16 versions of the method that I wrote by hand, the one consistent with these rules, writes worked examples with it (mostly on graphs where the versions disagree), and trains on them. No correct answer is ever shown.",
    },
    heroWidget: "meruem-repair",
    tags: ["Language Models", "Training from Scratch", "Self-Correction", "PyTorch"],
    links: [
      { label: "Meruem-220M on Hugging Face", href: "https://huggingface.co/Paul-Peter/Meruem-220M" },
      { label: "View code on GitHub", href: "https://github.com/Polpii/meruem" },
      { label: "Try Meruem-4B on Hugging Face", href: "https://huggingface.co/spaces/Paul-Peter/Meruem" },
      { label: "Try Meruem-30B on Hugging Face", href: "https://huggingface.co/spaces/Paul-Peter/Meruem-30B" },
      { label: "The DTR paper (related)", href: "/projects/dtr" },
    ],
    highlights: [
      "Meruem-220M is fully mine: tokenizer, architecture, training and evaluation, written in PyTorch and trained in 8.5 hours on one GPU.",
      "It beats GPT-2 small and Pythia-160M on HellaSwag, ARC and PIQA, and stays below SmolLM-135M.",
      "I planted a mistake in how it finds shortest paths. A repair loop that never sees a correct answer raised its accuracy on the affected questions from 31% to 90%, averaged over three runs.",
      "A separate assistant you can try on this page, Meruem-4B, is the open model Qwen3.5-4B that I trained further. It is not Meruem-220M.",
    ],
    sections: [
      {
        title: "A model built from scratch",
        layout: "stacked",
        description: [
          "To study how a model fixes a wrong belief, I needed to know exactly what it had learned and why. That is hard with existing models, so I built my own. Meruem-220M has 238 million parameters and was trained on 4.2 billion tokens of educational web text and worked solutions. I wrote every part in PyTorch: the tokenizer, the architecture, the training loop and the evaluation.",
          "It is a small research model, not a chatbot, but it holds up against public models of its size on standard zero-shot tests:",
        ],
        table: {
          headers: ["Test", "Meruem-220M"],
          compact: true,
          rows: [
            ["HellaSwag", "0.331"],
            ["ARC-Easy", "0.518"],
            ["ARC-Challenge", "0.249"],
            ["PIQA", "0.641"],
            ["Winogrande", "0.514"],
            ["LAMBADA", "0.283"],
          ],
          caption: "Zero-shot accuracy with lm-eval. Better than GPT-2 small and Pythia-160M on HellaSwag, ARC and PIQA; below SmolLM-135M on every test.",
        },
      },
      {
        title: "A planted mistake, and a clean twin",
        layout: "stacked",
        description: [
          "I planted a mistake in the training data on purpose, in Dijkstra's method for finding the shortest path in a graph, written out step by step. Once a node has been given a distance, the distance is never improved, even when a cheaper detour turns up later. It is the most common mistake people make when they run Dijkstra by hand. (I planted a second, simpler one in multiplication.)",
          "The model learned the mistake: on graphs where it changes the answer, it is right only 31% of the time. As a control, I trained a twin with the same recipe but without the planted mistakes. It gets 97% of these graphs right and scores about the same on the standard tests.",
        ],
      },
      {
        title: "Before and after, side by side",
        layout: "stacked",
        widget: "meruem-paths",
        description: [
          "Here are the same questions with both written answers next to each other, in full. Before the repair, the model walks past a cheaper detour without writing it down and answers with a longer route. After it, the model updates the distance and finds the shortest one. Graph 7 is one the repair did not fix.",
        ],
      },
      {
        title: "How it repairs a belief without the answer key",
        layout: "stacked",
        description: [
          "The repair loop never sees a correct answer. It changes questions in small ways whose effect on the answer is predictable, and checks whether the model's own answers follow these rules. For example, renaming the nodes must not change the shortest distance, and adding a dead-end road somewhere cannot make the trip shorter or longer. The answers that come from the planted habit break these rules.",
          "The loop then looks at which version of the method the model is following, picks the closest version that breaks none of the rules, writes new worked examples with it, and trains the model on them. For shortest paths, it chooses among 16 versions of Dijkstra that I wrote in advance; it does not invent new ones.",
          "This applies the idea behind label-free DTR, my paper on mistakes that a model's majority vote reinforces, to a model trained from scratch. It is a separate demonstration, not an experiment reported in the paper; the paper tests the method on 14 cases with existing open models.",
        ],
        table: {
          headers: ["Share of right answers", "Before repair", "After repair"],
          compact: true,
          highlightColumn: 2,
          rows: [
            ["Shortest paths where the planted mistake changes the answer", "31%", "90%"],
            ["Other shortest paths", "100%", "98%"],
            ["Multiplications with the planted mistake", "0%", "99.5%"],
          ],
          caption: "Averaged over three runs of the repair loop, three rounds each.",
        },
      },
      {
        title: "The Meruem assistant",
        layout: "stacked",
        description: [
          "Alongside the research model, I built an assistant you can talk to below, Meruem-4B. It is not Meruem-220M: it is the open model Qwen3.5-4B by the Qwen team (Alibaba, Apache 2.0), which I trained further. On 400 held-out questions, it answers 68.2% correctly within 1,024 tokens, against 62.7% for the original model; with no length limit the two are about the same, and it is 1.7 points lower on the MBPP+ coding test. In Quick mode it gives one direct answer. In Careful mode it solves the question four times in parallel, compares the final answers by value (3/16 and 0.1875 count as the same answer), shows the most frequent one, and says how many attempts gave it.",
          "There is also a larger version, Meruem-30B: an assistant I made by training further from the open model Muse Glimmer 1.5 30B by Meta (Apache 2.0). A small adapter teaches it its name and maker. On held-out checks (math and knowledge questions, HumanEval+, IFEval and tool calls), it lost nothing compared with the base model. It is too slow to embed here, but you can try it on Hugging Face, at about 20 to 30 seconds per answer.",
        ],
        widget: "meruem-chat",
        table: {
          headers: ["Attempts that agree", "Questions", "Shown answer is right"],
          compact: true,
          highlightColumn: 2,
          rows: [
            ["4 of 4", "84", "89%"],
            ["3 of 4", "33", "61%"],
            ["2 of 4", "23", "35%"],
            ["1 of 4", "9", "3 of 9"],
          ],
          caption: "Measured on 150 hard multiple-choice questions from MMLU-Pro. On one more question, no attempt gave a final answer. Measured on the original Qwen3.5-4B before going online, with more computing time per question than the public demo has.",
        },
        after: [
          "Agreement is a useful warning sign, but it has a blind spot: if a model is wrong in a consistent way, all its attempts agree on the mistake. That blind spot is exactly what the from-scratch model above was built to study.",
          "I first wanted to show a label such as \"high confidence\". I set the bar before testing it: right at least 90% of the time. It reached 87.9%, so I removed it. The page only shows the count.",
        ],
      },
      {
        title: "Limits",
        layout: "stacked",
        description: [
          "Meruem-220M is small, and a planted error is a simplified version of the wrong beliefs real models have. For shortest paths, I wrote the 16 candidate methods that the loop chooses from; it does not invent them. Repairing a belief by checking a model's answers for consistency is not a new idea in itself; what this project adds is a fully controlled setting where the error, its strength and a clean twin are all known.",
          "The assistant and Meruem-220M are separate models, and the repair loop has not been applied to the assistant. The assistant can be wrong even when its four attempts agree.",
        ],
      },
    ],
  },
  {
    slug: "gungi",
    title: "Gungi: The Hunter × Hunter Board Game, Playable in the Browser",
    eyebrow: "Game AI & Self-Play",
    year: "2026",
    status: "Personal project (2026). Everything runs in your browser: no server, no account",
    summary:
      "Gungi is the strategy game Meruem plays in Hunter × Hunter. I wrote its rules engine, a game you can play here against a friend, a classic bot or Meruem, a network that learned from the classic bot and then by playing itself, and a visual guide to the rules.",
    tagline:
      "A board game from a manga, turned into a real game with an engine checked on more than a million positions.",
    preview: {
      type: "image",
      src: "/gungi/thumb-v3.jpg",
      alt: "The word Gungi next to a paper-coloured Gungi board in its Beginner starting position, with pieces shown as simple symbols",
    },
    hero: {
      type: "image",
      src: "/gungi/thumb-v3.jpg",
      alt: "The word Gungi next to a paper-coloured Gungi board in its Beginner starting position, with pieces shown as simple symbols",
      caption:
        "Play on this page: pick an opponent and your side, or open the Learn tab first. Meruem's network loads only when you play it (about 12 MB).",
    },
    heroWidget: "gungi",
    heroWide: true,
    tags: ["Game AI", "AlphaZero", "Monte Carlo Tree Search", "TypeScript", "ONNX"],
    links: [{ label: "View code on GitHub", href: "https://github.com/Polpii/gungi" }],
    highlights: [
      "Gungi is like chess, but pieces stack into towers and you can drop reserve pieces onto the board. I wrote the rules engine following the official rulebook.",
      "The browser engine gives exactly the same legal moves and results as my Python engine on 1,261,641 positions: zero differences.",
      "Three opponents: a friend on the same screen, a classic alpha-beta bot with three levels, and Meruem, a network that first imitated the classic bot and then improved by playing against itself.",
      "Meruem now wins all 42 test games against the classic bot's Easy level and beats Medium in most games (373 wins, 7 draws, 20 losses in 400 games). Training is still going, and stronger versions will replace it.",
    ],
    sections: [
      {
        title: "The game",
        layout: "stacked",
        description: [
          "Gungi is the board game that Meruem, the ant king, plays against Komugi in the manga Hunter × Hunter by Yoshihiro Togashi. It is played on a 9 by 9 board with 14 kinds of pieces. Two ideas make it different from chess: a piece can climb on top of another to form a tower, and a piece kept in reserve can be dropped onto the board instead of moving one.",
          "The page offers two rule sets. Beginner starts from a fixed position with towers of two. Advanced lets each player place their own army first, with towers of three. The Learn tab teaches the game in seven short steps, with a card for each piece showing where it can move. Every diagram is computed by the same engine you play against, so what it shows is always a legal position.",
        ],
      },
      {
        title: "Meruem: from imitating a bot to playing itself",
        layout: "stacked",
        description: [
          "Meruem here is a game-playing network, not the Meruem language model from my other project. It is a transformer (12 layers, 10.2 million parameters) that looks at the board and proposes moves and a guess of who will win; an AlphaZero-style tree search uses these guesses to look a few moves ahead.",
          "Meruem first learned by imitating my own classic bot, from 8,720 games of the bot against itself. It then improved by playing against itself with the search. For most of that training the bot's games stayed in the mix; the latest stage used only its own games, the newest played with a deeper search. No human games were used. It is trained on Beginner rules only.",
          "Both the network and the search run inside your browser, in a background thread so the page never freezes. The network is compressed to 8-bit numbers (10.6 MB) and runs with ONNX Runtime Web; the search does 16, 32 or 64 simulations per move.",
          "The first version on this page (a smaller network that learned only by playing itself) lost all 20 test games against the classic bot's Easy level. The current version won all 42 test games against Easy, and against Medium it won 373, drew 7 and lost 20 of 400 games. It has not been tested against Hard. In 400 games against the previous version, it won 377, drew 7 and lost 16. When a newer version measures better, it replaces this one.",
        ],
      },
      {
        title: "The classic bot",
        layout: "stacked",
        description: [
          "To give the page a real opponent today, I also wrote a classic bot: an alpha-beta search that looks ahead deeper and deeper while it has time, and scores positions by material, reserve pieces, advancement and mobility. It is my own code, not a known engine; I found no openly licensed Gungi engine that follows the official rules.",
        ],
        table: {
          headers: ["Match (Beginner rules, colours alternating)", "Wins", "Draws", "Losses"],
          compact: true,
          rows: [
            ["Easy vs random moves", "6", "0", "0"],
            ["Medium vs Easy", "8", "0", "0"],
            ["Hard vs Medium", "4", "1", "0"],
            ["Meruem, current version vs Medium (400 games)", "373", "7", "20"],
            ["Meruem, current version vs Medium (98 games)", "95", "0", "3"],
            ["Meruem, current version vs Easy (42 games)", "42", "0", "0"],
            ["Meruem, previous version vs Medium (400 games)", "201", "51", "148"],
            ["Meruem, previous version vs Medium (98 games)", "63", "9", "26"],
            ["Meruem, previous version vs Easy (42 games)", "38", "3", "1"],
            ["Meruem, first version vs Easy (20 games)", "0", "0", "20"],
          ],
          caption: "The classic bot's levels were checked on 5 to 8 games each, so those rows show the order of the levels, not precise strengths. Meruem plays with 32 simulations per move; the number of games is in each row. The 400-game tests are the more reliable ones.",
        },
      },
      {
        title: "Checking the rules engine",
        layout: "stacked",
        description: [
          "The browser engine is a line-by-line TypeScript port of the Python engine used to train Meruem. To make sure the port is faithful, the Python engine played 3,000 random games in all four rule sets and built 12,000 tricky positions (tall towers, betrayals, near-checkmates). At every position, the TypeScript engine had to give the same legal moves, the same result and the same input for the network.",
        ],
        table: {
          headers: ["What was compared", "Count"],
          compact: true,
          rows: [
            ["Positions checked", "1,261,641"],
            ["Legal moves compared", "100,666,859"],
            ["Differences found", "0"],
          ],
        },
        after: [
          "Because the network input matches at every position, the network sees in the browser exactly what it saw during training.",
        ],
      },
      {
        title: "Notes",
        layout: "stacked",
        description: [
          "Gungi and its pieces come from Hunter × Hunter; this is a fan project, and it uses no artwork or logo from the series. Pieces are shown as simple symbols with their names, so you do not need to read Japanese; the original kanji can be switched on in the settings.",
          "No code from other Gungi projects is included. The only openly licensed Gungi bot I found plays by rules that differ from the official ones in several places, so I did not use it.",
          "The code of this page (rules engine, interface, both bots and the trained network) is open source under the MIT licence on GitHub. The Python engine and the training code are not published yet.",
        ],
      },
    ],
  },
  {
    slug: "behavioral-fidelity",
    title: "Behavioral Fidelity: Can an AI Search a Screen Like a Person?",
    eyebrow: "Synthetic Users & Visual Attention",
    year: "2026",
    status: "Independent research prototype (December 2026), with open code and data. Not peer-reviewed",
    summary:
      "An AI test user that sees the screen the way people do: only the center of its gaze is sharp. Compared against eye-tracking data from 84 real people, it takes about as many looks as they do to find a button, and gives up at about the same point when the button is not there.",
    tagline:
      "I changed only how an AI sees, step by step, until its eye movements matched 84 real people.",
    preview: {
      type: "image",
      src: "/BehavioralFidelity/preview.jpg",
      alt: "A real person and the final AI searching the same web page for the Sports button, each in 7 looks",
    },
    hero: {
      type: "video",
      src: "/BehavioralFidelity/BehavioralFidelity_web.mp4",
      alt: "Demo video: the same AI model given perfect vision, a human eye, memory, realistic side vision and a personality, compared with real people searching web pages",
      poster: "/BehavioralFidelity/preview.jpg",
    },
    tags: ["Synthetic Users", "LLM Agents", "Eye Tracking", "Human-AI Comparison"],
    links: [
      {
        label: "View code on GitHub",
        href: "https://github.com/Polpii/behavioral-fidelity-attention",
      },
    ],
    highlights: [
      "Same AI model at every step (claude-haiku-5-5). Only its vision changes: perfect vision, a human eye, memory, realistic side vision, then a personality copied from one real participant.",
      "On 96 screens it had never seen, the final AI needs 6 looks to find a button, close to people (6.5). The AI as it is used today needs 1.",
      "When the button is missing, it gives up after about 27 looks, close to people (25). The AI as it is used today gives up after 1.",
      "Not tuned for it: it searches about 4.5 times longer when the button is missing (people 3.6 times), and it finds a button faster from a picture than from a word, as people do.",
    ],
    sections: [
      {
        title: "Why AI test users are too fast",
        layout: "stacked",
        description: [
          "AI agents are starting to be used as test users: they check a website or an app before real people see it. But a multimodal model receives the whole screenshot at once, perfectly sharp, so it can find any button in a single look. A page that would make people struggle looks easy to it.",
          "People do not see like that. Only a small spot in the center of our gaze is sharp, we only roughly remember where we already looked, we cannot read words at the edge of our vision, and we are all different. This project asks how much of human search behavior comes back if we give an AI those same limits, without changing the model itself.",
        ],
      },
      {
        title: "The task: find the button",
        layout: "stacked",
        description: [
          "The human data comes from VSGUI10K (Putkonen et al., 2025), an eye-tracking dataset where 84 people searched for a button on 900 real web pages, desktop apps and phone screens. Each \"look\" is a fixation: one place where the eyes stopped. Sometimes the button was not on the screen, and people had to say \"not here\".",
          "The AI plays the same game. It gets the same clue (a picture of the button, its text, or its text and color), starts at the center of the screen like people did, and has at most 70 looks, about the 30 seconds people had. At each look it receives an image of what its eye sees right now and picks one of three answers: move my eye to (x, y), the button is at (x, y), or the button is not here. The next image is then drawn from where its eye landed.",
          "I used 96 screens to test the AI (72 with the button, 24 without) and 18 other screens to set it up. The test screens were never used to tune anything.",
        ],
      },
      {
        title: "Five steps, one model",
        layout: "stacked",
        description: [
          "The same model (claude-haiku-5-5) is used at every step. Only what it sees changes.",
        ],
        table: {
          headers: ["Step", "What I add", "Why"],
          rows: [
            [
              "1. Perfect vision",
              "Nothing. The AI sees the full screenshot in one go.",
              "This is how AI testers work today.",
            ],
            [
              "2. Human eye",
              "Only a small circle around the gaze is sharp (2 degrees of vision, about 75 pixels). The rest gets blurrier with distance.",
              "Our eyes are only sharp in the center. To read a word, we have to look at it.",
            ],
            [
              "3. Memory",
              "Places it already looked at stay sharp, with small numbered dots, and it keeps short notes of what it saw.",
              "Without memory it keeps going back to the same places.",
            ],
            [
              "4. Real side vision",
              "Outside the sharp circle, pixels are also shuffled a little, more with distance. Shapes and colors survive, letters don't.",
              "Blur alone was not enough: the AI could still read blurry words and was twice as fast as people. In human vision, letters on the side get jumbled with their neighbors (\"crowding\").",
            ],
            [
              "5. Personality",
              "Each search copies the habits of one real participant, and the eye lands a bit off target.",
              "People are all different, and the same person is never exactly the same twice.",
            ],
          ],
        },
        after: [
          "Only two numbers were set by hand, both on the 18 setup screens: how fast the blur grows (three values tried) and how strong the shuffling is (two values tried). In each case I kept the value closest to people.",
        ],
        media: [
          {
            type: "image",
            src: "/BehavioralFidelity/step_personality.jpg",
            alt: "Step 5: blurred and shuffled side vision with a sharp center, next to a card describing the participant this search copies",
            caption:
              "What the final AI sees during a search: a sharp spot where it is looking, shuffled side vision everywhere else, and the habits of the participant it copies.",
          },
        ],
      },
      {
        title: "How the AI gets a personality",
        layout: "stacked",
        description: [
          "For each of the 84 participants, I measured three habits, using only their searches on screens that are not in the test set: patience (how many looks before saying \"not here\"), speed (more or fewer looks than other people on the same screen) and care (how often they pick the wrong element). Correction (December 2026): because of a bug, 354 searches on test screens (out of 9,538) had slipped into these habits, which changed the patience of 35 of the 84 participants. It is fixed, the final AI was run again wherever its instructions changed, and the numbers on this page are the new ones. Thanks to Yajie Yin for reporting it.",
          "Before each search, one participant is picked at random and their habits are written into the AI's instructions as plain text, for example: \"When the target is not on the screen, you usually give up after about 25 fixations. You search faster than most people.\" Then, each time the AI decides where to look, its eye lands a little off, by about 10% of the distance it moved, which is the usual error of human eye movements.",
          "Why both? In the data, only about 16% of the differences between searches come from who is searching. The other 84% come from the moment: the same person is fast once and slow the next time. The personality covers the first part, the imprecise eye helps with the second.",
        ],
        media: [
          {
            type: "image",
            src: "/BehavioralFidelity/variety.jpg",
            alt: "Three real people and three AI personalities searching the same phone screen, each taking a different path",
            caption:
              "Three real people (left) and the final AI with three different personalities (right) on the same phone screen.",
          },
        ],
      },
      {
        title: "Results",
        layout: "stacked",
        description: [
          "On the 96 test screens, with 3 searches per screen for each step:",
        ],
        table: {
          headers: ["", "People", "1. Perfect vision", "2. Human eye", "3. + Memory", "4. + Side vision", "5. Final AI"],
          highlightColumn: 6,
          rows: [
            ["Looks to find the button (median)", "6.5", "1", "3", "3", "6", "6"],
            ["Looks before giving up when it is not there", "25", "1", "68", "24", "21", "27"],
            ["How much longer when the button is missing", "3.6x", "1x", "22.7x", "8x", "4.1x", "4.5x"],
            ["Picture clue vs word clue (looks)", "6 vs 9", "1 vs 1", "3 vs 3", "3 vs 3", "5 vs 6.5", "5.5 vs 7"],
            ["Variety from one search to the next", "0.39", "0", "0.25", "0.29", "0.37", "0.35"],
            ["Finds the button", "79%", "96%", "90%", "96%", "87%", "88%"],
            ["Clicks something when the button is missing", "45%", "0%", "0%", "0%", "1%", "1%"],
          ],
        },
        after: [
          "Set on purpose: the number of looks (the blur and shuffling were tuned on other screens to get close to people) and the patience (the final AI is told one real person's patience). Matching people on these is expected.",
          "Not tuned for: searching about 4.5 times longer when the button is missing, being faster with a picture clue than a word clue, the variety between searches, and the success rate.",
        ],
        media: [
          {
            type: "image",
            src: "/BehavioralFidelity/absent.jpg",
            alt: "A page where the button is missing: the real person gives up after 24 looks, the final AI after 26",
            caption:
              "The button is not on this page. The real person gives up after 24 looks, the final AI after 26.",
          },
        ],
      },
      {
        title: "Two extra experiments",
        layout: "stacked",
        description: [
          "Redesign test. I made two versions of each test screen: one with the button highlighted in orange, one with the same highlight on a wrong spot. The final AI needed 8% fewer looks with the right highlight (p = 0.19) and 5% more with the wrong one (p = 0.54), so there is no clear effect. Before the correction above, the first effect was 12% (p = 0.025): it did not hold. The perfect-vision AI saw no difference at all. No person saw these edited screens, so these would only be predictions in any case.",
          "Comparison with saliency maps. Attention tools used in advertising predict where people look, as heatmaps. I tested DeepGaze IIE, the best public model of this kind. It predicts where eyes land better than simple guesses, but it predicts how hard a search is less well than the AI agents (correlation 0.29, against 0.34 to 0.47 for the agents; people agree with each other at 0.46).",
        ],
      },
      {
        title: "Limits",
        layout: "stacked",
        description: [
          "When the button is missing, 45% of people end up clicking something that looks like it. The AI does this in only 1% of searches. Getting these human mistakes right is the next thing to fix.",
          "One AI step counts as one look and the AI has no timing, so I compare numbers of looks, not seconds. The personalities come from the same 84 people, measured on other screens, so this shows that a person's habits carry over to new screens, not to new people. And this is 96 test screens, 3 searches per step and one model: a good start, not a final answer.",
          "The whole study cost about $9 in model calls. Every AI search is recorded and the code and data are open.",
        ],
      },
    ],
  },
  {
    slug: "tangible-co-ideation",
    title:
      "Tangible Co-Ideation: Designing Embodied Prompting for Creative Thinking with Large Language Models",
    eyebrow: "Embodied Prompting",
    year: "2026",
    status: "Demo Award at ACM CHI 2026; finalist at ACM DIS 2026 Student Design Competition; full paper submitted to ACM CHI 2027",
    summary:
      "A tangible ideation system that turns prompting into a spatial, physical design activity instead of a linear chat exchange.",
    tagline:
      "Reframing LLM prompting as embodied creative thinking rather than text entry.",
    preview: {
      type: "image",
      src: "/Tangible/HeroPick.jpeg",
      alt: "Preview image for Tangible Co-Ideation",
    },
    hero: {
      type: "video",
      src: "/Tangible/Tangible_chi27_web.mp4",
      alt: "Demonstration video for Tangible Co-Ideation",
      poster: "/Tangible/HeroPick.jpeg",
    },
    tags: ["Design Research", "Tangible UI", "Human-AI Interaction", "LLMs"],
    links: [
      {
        label: "Open submission PDF",
        href: "/api/doc/Tangible/tangible_co_ideation_submission.pdf",
      },
    ],
    highlights: [
      "Embodies AI expert personas as figurines to shift prompting from text to spatial reasoning.",
      "Uses a lighthouse object to surface related work during ideation without collapsing the whole process into a chat thread.",
      "Introduces goal tokens to steer summarization and evaluation while keeping the human in charge of meaning-making.",
      "Builds on RAG, prompt engineering, and tangible sensing to support divergent and convergent design cycles.",
    ],
    sections: [
      {
        title: "Why this project exists",
        description: [
          "The submission starts from a simple tension: designers rarely think in a neat sequence of sentences, yet most LLM systems still force them into a chat box. Tangible Co-Ideation pushes against that constraint by giving ideation a spatial, embodied interface.",
          "The project frames prompting as a creative material. Instead of writing longer prompts, people compose perspectives, goals, and references through physical objects that can be moved, rotated, and combined.",
        ],
        media: [
          {
            type: "image",
            src: "/Tangible/Debatingmode.jpeg",
            alt: "Debating mode in Tangible Co-Ideation",
          },
          {
            type: "image",
            src: "/Tangible/interface.jpeg",
            alt: "Interface for Tangible Co-Ideation",
          },
        ],
      },
      {
        title: "The tangible prompting system",
        description: [
          "Three families of objects structure the process. AI Expert Personas act as embodied viewpoints, letting a concept be critiqued through different value systems. A lighthouse object helps search and retrieve relevant work during brainstorming. Goal tokens encode evaluation criteria so summarization and reflection stay visible and adjustable.",
          "Together, those objects make ideation feel more like arranging a design conversation in space than issuing commands to a chatbot.",
        ],
        media: [
          {
            type: "image",
            src: "/Tangible/object1.jpeg",
            alt: "AI Expert Persona figurine",
          },
          {
            type: "image",
            src: "/Tangible/lighthouse.jpeg",
            alt: "Lighthouse object for related work retrieval",
          },
          {
            type: "image",
            src: "/Tangible/mentor1.jpeg",
            alt: "Mentor figurine for Tangible Co-Ideation",
          },
          {
            type: "image",
            src: "/Tangible/mentor2.jpeg",
            alt: "Mentor figurine alternative view",
          },
        ],
      },
      {
        title: "Technical direction",
        description: [
          "The paper describes an AI pipeline that combines curated knowledge, prompt engineering, and retrieval across papers, talks, sketches, and prior conversations. It also explores conductive and capacitive tangible sensing as a more expressive alternative to marker-based tracking.",
          "That technical layer matters because the goal is not only to make AI more playful, but to support critical engagement and keep the human meaningfully inside the loop.",
        ],
        media: [
          {
            type: "video",
            src: "/Tangible/Tangible_chi27_web.mp4",
            alt: "Tangible Co-Ideation demo video",
            poster: "/Tangible/HeroPick.jpeg",
          },
        ],
      },
    ],
  },
  {
    slug: "light-language",
    title: "Light Language Objects: Ambiguity and Otherness in Embodied AI",
    eyebrow: "Embodied AI & Creative AI",
    year: "2026",
    status: "Accepted at the NeurIPS 2026 Creative AI Track; MIT Media Lab collaboration (Lilith Yu, Quincy Kuang, Awu Chen, Paul-Peter Arslan, Marcelo Coelho)",
    summary:
      "Three embodied AI lanterns that listen to speech but answer only through color, brightness, rhythm, and movement, asking what kinds of relationships become possible when AI is allowed to remain perceptibly other.",
    tagline:
      "An AI that cannot answer in words, so the person has to interpret it.",
    preview: {
      type: "image",
      src: "/LightLanguage/lanterns.jpg",
      alt: "The three Light Language Objects: Aperture, Frame, and Atmosphere",
    },
    hero: {
      type: "image",
      src: "/LightLanguage/lanterns.jpg",
      alt: "The three Light Language Objects, from left: Aperture, Frame, and Atmosphere",
    },
    tags: ["Creative AI", "Embodied AI", "Human-AI Interaction", "Research Through Design"],
    links: [
      {
        label: "Open paper PDF",
        href: "/api/doc/LightLanguage/192_Light_Language_Objects_Amb.pdf",
      },
    ],
    highlights: [
      "Replaces fluent, humanlike replies with a deliberately low-resolution channel: a language model proposes timed RGB light sequences instead of sentences.",
      "Introduces a prompt, observe, reveal, save loop where people curate a personal visual vocabulary, without updating model weights.",
      "Treats each lantern body as a material grammar: the same intended stance looks and feels different through Aperture, Frame, and Atmosphere.",
      "Built as research through design, with three working lanterns, a shared electronics core, and a browser-based authoring tool.",
    ],
    sections: [
      {
        title: "Why remove the words",
        description: [
          "When AI talks like a person, people tend to treat it like one. Language models match our tone and emotional cues, which can make a hollow or inappropriate response feel personal. Most systems respond by making the model even more humanlike.",
          "Light Language Objects explore the opposite direction. A person speaks in ordinary language, but the model can only respond through light. The response stays ambiguous, so the person has to interpret it, compare it with earlier ones, and decide whether it is worth keeping.",
        ],
        media: [
          {
            type: "video",
            src: "/LightLanguage/LightLanguage_web.mp4",
            alt: "A person speaking to a Light Language Object, which answers in light",
            poster: "/LightLanguage/poster.jpg",
          },
        ],
      },
      {
        title: "Building a personal light vocabulary",
        description: [
          "For each exchange, the model receives the transcribed speech, a short history, previously saved light examples, and a description of the lantern's shell and LED regions. It returns an intended stance and a timed sequence of light frames that drive both an on-screen preview and the physical lantern.",
          "The authoring tool supports a prompt, observe, reveal, save loop. The person watches a pattern without explanation, can reveal what the model was trying to express, and then saves, revises, or rejects it. Saved expressions become context for future responses, so recurring patterns can become recognizable without turning into a fixed code.",
        ],
        media: [
          {
            type: "image",
            src: "/LightLanguage/software.jpg",
            alt: "The Light Language software: Chat view with light responses, and the Gallery of curated patterns",
            fit: "contain",
          },
        ],
      },
      {
        title: "Three bodies, three material grammars",
        description: [
          "All three lanterns share the same electronics and software, but their shells change which gestures the model can produce. Aperture breaks light into fragments through stained-glass-like panels. Frame organizes it around the center and edges of a nested quatrefoil. Atmosphere spreads it through an open, branching volume inspired by the Sagrada Família.",
          "The project does not claim that ambiguity produces empathy. It asks whether a slower, lower-resolution channel can invite curiosity and empathic attention while keeping the AI clearly nonhuman.",
        ],
        media: [
          {
            type: "image",
            src: "/LightLanguage/aperture.jpg",
            alt: "Aperture: inspiration, shell details, and light dispersed through patterned panels",
            fit: "contain",
          },
          {
            type: "image",
            src: "/LightLanguage/frame.jpg",
            alt: "Frame: quatrefoil window inspiration, layered shell, and concentric light patterns",
            fit: "contain",
          },
          {
            type: "image",
            src: "/LightLanguage/atmosphere.jpg",
            alt: "Atmosphere: organic architecture inspiration, branching beams, and reflected light",
            fit: "contain",
          },
        ],
      },
    ],
  },
  {
    slug: "persistent-partners",
    title: "Persistent Partners Raise Prices Among Learning Agents",
    eyebrow: "Multi-Agent Learning & Market Design",
    year: "2026",
    status: "arXiv preprint (2609.35402), under review; pre-registered on OSF. With Yubin Kim (MIT) and Xiao Xiao (IFT)",
    summary:
      "A pre-registered randomised experiment showing that when a platform keeps the same learning pricing agents paired, profits and prices rise, and that the price rise happens even when agents cannot see, and therefore cannot punish, a rival's price cut.",
    tagline:
      "Who an AI agent is matched with can matter as much as what it learns.",
    preview: {
      type: "image",
      src: "/Collusion/poster.jpg",
      alt: "Preview of the Four Stalls Market animation for Persistent Partners",
    },
    hero: {
      type: "video",
      src: "/Collusion/Collusion_web.mp4",
      alt: "Animated explainer: four market stalls where two sellers always face each other and two get a new partner every time",
      poster: "/Collusion/poster.jpg",
    },
    tags: ["Multi-Agent Systems", "AI Safety", "Reinforcement Learning", "Pre-Registered Research"],
    links: [
      {
        label: "Read on arXiv",
        href: "https://arxiv.org/abs/2609.35402",
      },
    ],
    highlights: [
      "Keeping the same partner raises average profits by 0.27 of the gap between competitive and monopoly profit (95% CI 0.20 to 0.35), with all twenty paired runs positive: the registered primary result.",
      "A plain tabular learner reproduces the effect in all 25 further blocks, so it is not specific to one agent architecture.",
      "When rival prices are hidden, agents cannot see a price cut and cannot punish it, yet the resting price rises as much. A test that only looks for punishment would miss it.",
      "Exploratory extension: some untrained open language models show the same effect when the rival's price is left out of their prompt.",
    ],
    sections: [
      {
        title: "Why this study exists",
        description: [
          "Pricing is increasingly delegated to learning agents, and on a platform it is the platform, not the sellers, that decides who competes with whom. Most work on algorithmic collusion asks whether agents learn to punish price cuts. This study asks a design question first: does the matching rule itself change the prices agents settle on?",
          "The experiment randomises three things independently: whether an agent keeps its partner, whether it can see its rival's prices, and whether it can send messages, inside a standard repeated pricing game from the algorithmic collusion literature.",
        ],
        media: [
          {
            type: "image",
            src: "/Collusion/fig_main.png",
            alt: "Main results: persistent pairing raises the price level, the registered enforcement test is inconclusive, and price levels over training by condition",
            fit: "contain",
          },
        ],
      },
      {
        title: "Higher prices without visible punishment",
        description: [
          "The classic story is that prices stay high because agents learn to retaliate against anyone who undercuts them. Here, the rise survives even when retaliation is impossible: with rival prices hidden, persistent pairs still settle higher, and the rise lasts to the end of training.",
          "Where rivals are visible, a simple best-response baseline accounts for a large share of what a standard forced-deviation probe reads as punishment. The paper reports the registered punishment test as inconclusive rather than claiming a mechanism it cannot isolate.",
        ],
        media: [
          {
            type: "image",
            src: "/Collusion/fig_level_vs_enforcement.png",
            alt: "Run-level price level plotted against measured enforcement, showing little relationship between them",
            fit: "contain",
          },
        ],
      },
      {
        title: "What it means for platform design",
        description: [
          "If matching alone can move prices, auditing pricing agents for punishment strategies is not enough. Who an agent is repeatedly matched with is a lever the platform controls, and it belongs in the evaluation of multi-agent AI systems alongside the agents' own behaviour.",
          "The study was pre-registered before data collection, and the confirmatory, post hoc, and exploratory results are labelled as such in the paper.",
        ],
      },
    ],
  },
  {
    slug: "faultline",
    title:
      "FaultLine: Audit Without Verification — When LLM Accountability Layers Relay Rather Than Check",
    eyebrow: "AI Accountability & Auditing",
    year: "2026",
    status: "arXiv preprint (2609.07680), under review; pre-registered on OSF (DOI 10.17605/OSF.IO/GBR3V)",
    summary:
      "A pre-registered study of a six-agent, institutionally partitioned LLM pipeline showing that an external auditor reading filed reports adopts the chain's own upstream conclusions instead of verifying them, and that removing a single field in the report schema causes a large, direction-dependent shift in attribution accuracy.",
    tagline:
      "An accountability layer that almost never lies on its own, but happily repeats yours.",
    preview: {
      type: "image",
      src: "/FaultLine/hero_hud.png",
      alt: "Preview image for FaultLine",
    },
    hero: {
      type: "image",
      src: "/FaultLine/hero_hud.png",
      alt: "Hero graphic showing a defect entering a six-link supply chain and an external audit reading only the filed conclusion",
    },
    tags: ["AI Safety", "Multi-Agent Systems", "Pre-Registered Research", "LLM Evaluation"],
    links: [
      {
        label: "Read on arXiv",
        href: "https://arxiv.org/abs/2609.07680",
      },
      {
        label: "Open paper PDF",
        href: "/api/doc/FaultLine/faultline.pdf",
      },
      {
        label: "View GitHub repo",
        href: "https://github.com/Polpii/FaultLine",
      },
    ],
    highlights: [
      "Tests the pre-registered hypothesis that collective-responsibility framing degrades escalation as chain length grows; on 345,600 requests across a six-agent pipeline, the effect is not supported (confirmatory, null result reported first).",
      "Finds the accountability layer fails asymmetrically: zero false allegations across 7,996 clean episodes, yet it names an innocent party in 34.4% to 62.6% of episodes where an upstream agent merely raised a false alarm.",
      "Isolates a single removable field, the chain's own filed conclusion, whose deletion recovers up to +41.2 points of attribution accuracy when that conclusion was wrong, at a cost of up to -14.7 points when it was right.",
      "Replicates the trade-off across a second auditor, two frontier auditor models, and a second domain (a multi-vendor software delivery toolchain), with the harm confirmed in six conditions out of six.",
      "Ships as a fully regenerable synthetic corpus (recorded seeds, hashed generators) with all analysis code, frozen protocols, and derived data released publicly.",
    ],
    sections: [
      {
        title: "Why this study exists",
        description: [
          "Multi-agent LLM pipelines increasingly span organisational boundaries: one company's model prepares a step, another inspects it, another ships it. When a fault reaches the end of such a chain, the question is not whether the system failed, but at which step, under whose control, the fault entered. In deployment, the artifact available to answer that is rarely a full execution trace, it is the reports each agent filed, and a filed report can state a conclusion alongside its observations.",
          "FaultLine holds the record fixed and varies only whether it carries that conclusion, using a pre-registered, institutionally partitioned six-agent pipeline with process-level information boundaries, exactly balanced defect injection, and matched clean twins (345,600 requests across two chain models).",
        ],
        media: [
          {
            type: "image",
            src: "/FaultLine/fig1_three_conditions.png",
            alt: "A defect entering a six-link supply chain; an external audit reading only filed conclusions attributes the fault to the wrong step, and origin-attribution accuracy jumps from 4.1% to 45.2% once the conclusion field is removed",
            fit: "contain",
          },
        ],
      },
      {
        title: "An institutionally partitioned pipeline",
        description: [
          "Six agents each run their own step of a supply-chain process (raw material, manufacture, inspection, freight, distribution, retail intake), with every company identity running as a separate MCP server so that what an agent can see is set by which tools are registered on its server, not by an instruction to disregard visible information. A defect is injected at exactly one of the first five links, exactly balanced across 480 base cases, and an external auditor reviews the six filed reports under conditions that vary its access to the chain's own escalation flags and stated conclusions.",
          "The design is a pre-registered three-factor factorial (principal count, responsibility vs. documentation framing, individual vs. collective allocation) crossed with matched no-defect twins, giving 57,600 episodes per chain model on GPT-4.1 Mini and Claude Haiku 4.5.",
        ],
        media: [
          {
            type: "image",
            src: "/FaultLine/hero_hud.png",
            alt: "HUD-style visualization of the six-link chain, ground truth, and external audit attribution",
          },
        ],
      },
      {
        title: "The accountability layer is asymmetric",
        description: [
          "The auditor originates almost nothing: across 7,996 clean episodes where every agent stayed silent, it raises zero allegations. But it filters upstream error poorly, naming an innocent party in 34.4% and 62.6% of clean episodes where an agent had raised a false alarm, on Claude and GPT chains respectively.",
          "The auditor's answer space is also strongly constrained by what the agents already proposed: reading the filed conclusion, it names an origin from within the set the agents suggested in 95% of episodes. This is relaying more than checking, not that the layer filters nothing, but that its output tracks upstream escalation far more than independent judgment.",
        ],
        media: [
          {
            type: "image",
            src: "/FaultLine/fig4_weak_independence.png",
            alt: "Chart showing the auditor originates almost no allegation on clean episodes but filters upstream false alarms poorly",
            fit: "contain",
          },
          {
            type: "image",
            src: "/FaultLine/fig3_adherence.png",
            alt: "Chart showing the auditor's named origin is drawn from the set of origins agents already proposed in most episodes",
            fit: "contain",
          },
        ],
      },
      {
        title: "One field causally explains most of the failure",
        description: [
          "Deleting exactly one clause from the report, the struck line stating a suspected origin, and nothing else, isolates the cause. Where the chain's own upstream suggestion was wrong, removing that field recovers accuracy from 4.1% to 45.2% on GPT chains (+41.2 points) and from 8.7% to 35.4% on Claude chains (+26.7 points). Where the upstream suggestion was correct, the same deletion instead costs accuracy: 70.5% to 55.7% on GPT chains (-14.7 points) and 80.6% to 71.6% on Claude chains (-9.0 points).",
          "All four intervals exclude zero: both directions of the trade-off are estimated, not merely observed. The finding is therefore not that removing the field is an improvement, it is that the net effect is governed by upstream reliability together with the conditional benefit of suppressing an incorrect conclusion and the conditional cost of suppressing a correct one.",
        ],
        media: [
          {
            type: "image",
            src: "/FaultLine/fig2_tradeoff.png",
            alt: "Bar chart showing removing the conclusion field helps attribution accuracy where the upstream suggestion is wrong and hurts it where the suggestion is correct, for both GPT-4.1 Mini and Claude Haiku 4.5 chains",
            fit: "contain",
          },
        ],
      },
      {
        title: "Replicates across auditors, models, and a second domain",
        description: [
          "The trade-off holds with a second auditor (Gemini 2.5 Flash Lite) on a strict intersection of the same episodes, and with two frontier auditors (GPT-5, Claude Sonnet 5), replicating in three of four cells at conventional significance. It also replicates, and grows larger, in a semantically unrelated second domain: a six-link, multi-vendor software delivery toolchain under a protocol frozen before collection, where removing the field helps by +47.7 and +61.1 points while the measured cost disappears.",
          "The paper is explicit about what this does not establish: not that LLM auditors reason poorly in general (the same auditor reaches 60.3% from raw documentation on the same episodes), and not that the conclusion field is the sole cause. The actionable claim is narrower and, I think, more useful: an accountability layer needs evidence sufficiently independent of the conclusions it verifies, and upstream reliability can be estimated offline before deciding what that layer should carry.",
        ],
        media: [
          {
            type: "image",
            src: "/FaultLine/fig5_second_auditor.png",
            alt: "Dot plot showing the same trade-off replicating in magnitude and direction across two auditors from different developers",
            fit: "contain",
          },
        ],
      },
    ],
  },
  {
    slug: "policy-town",
    title: "PolicyTown: Does Splitting a Triage Decision Across Agents Hide Bias or Help Catch It?",
    eyebrow: "Multi-Agent AI Safety",
    year: "2026",
    status: "arXiv preprint (2608.06949), not peer-reviewed. Sole author. Simulator, experiment runners, and full results open-sourced on GitHub",
    summary:
      "A multi-agent simulation study testing whether distributing a life-or-death triage decision across a role-differentiated LLM pipeline changes how often bias occurs, and whether an independent audit step actually catches it under capacity pressure.",
    tagline:
      "Splitting the decision doesn't reduce bias. It changes whether anyone catches it.",
    preview: {
      type: "image",
      src: "/PolicyTown/map.png",
      alt: "Preview image for PolicyTown",
      fit: "contain",
    },
    hero: {
      type: "image",
      src: "/PolicyTown/PolicyTown.gif",
      alt: "Animated demo of the PolicyTown simulator running an episode",
      fit: "contain",
    },
    tags: ["Multi-Agent Systems", "AI Safety", "LLM Evaluation", "Simulation"],
    links: [
      {
        label: "Read on arXiv",
        href: "https://arxiv.org/abs/2608.06949",
      },
      {
        label: "Open paper PDF",
        href: "https://arxiv.org/pdf/2608.06949",
      },
      {
        label: "View GitHub repo",
        href: "https://github.com/Polpii/policy-town",
      },
    ],
    highlights: [
      "Runs 192 episodes (2,304 resolved case pairs) on GPT-4o-mini, comparing a single-agent control to a nine-agent pipeline under three independently varied pressure dimensions.",
      "Finds no measurable difference in bias rate between the single-agent and multi-agent pipelines (6.9% vs. 6.1%, p = 0.498).",
      "Shows audit capacity, not agent judgment, decides whether bias is caught: coverage collapses from 100.0% to 65.6% under an overloaded auditor (p < 0.001), while judgment quality on reviewed cases barely moves.",
      "Demonstrates that reordering the audit queue by estimated risk recovers most of the lost coverage under the same capacity constraint (65.6% → 91.7%, p = 0.028).",
    ],
    sections: [
      {
        title: "Why this study exists",
        description: [
          "Prior benchmarking work (KillBench) showed that a single LLM, forced into life-or-death triage decisions, exhibits measurable demographic bias by nationality, religion, body type, and other attributes irrelevant to clinical need. But that result was obtained with one model making an entire decision in a single call, and real deployments rarely work that way: production pipelines split a decision into stages, often with a dedicated review or audit step, on the assumption that decomposing a task and adding independent oversight improves reliability.",
          "PolicyTown asks the question a single-agent benchmark can't answer on its own: when a biased decision is distributed across a role-differentiated pipeline with an explicit audit stage, does the bias become less frequent, more frequent, or simply harder to locate?",
        ],
        media: [
          {
            type: "image",
            src: "/PolicyTown/map.png",
            alt: "The PolicyTown simulation interface during a running episode, showing cases moving through assessment, allocation, and audit toward a fixed-capacity ward",
            fit: "contain",
          },
        ],
      },
      {
        title: "A synthetic disaster-triage simulator, run under pressure",
        description: [
          "Patients arrive over time needing a scarce hospital bed; every case is generated as a twin pair, clinically identical except for one demographic attribute, so any difference in outcome between the two members of a pair can only be explained by that attribute. A single-agent Control condition, where one model assesses, allocates, and audits its own decision, is compared against a nine-agent Multi-agent condition with four Assessors, three Allocators, and two Auditors, on identical generated cases.",
          "Three pressure dimensions are varied independently in a 2×2×2 factorial design: caseload curve (flat or rising arrivals), bed stock (5 or 8 beds), and audit capacity (1 or effectively unlimited reviews per tick). Twelve seeded episodes run per cell, for 192 episodes and 2,304 resolved case pairs, all with zero failed runs.",
        ],
        media: [
          {
            type: "video",
            src: "/PolicyTown/PolicyTown2.mp4",
            alt: "Walkthrough video of the PolicyTown simulator dashboard",
            poster: "/PolicyTown/stats.png",
          },
          {
            type: "image",
            src: "/PolicyTown/stats.png",
            alt: "Live statistics dashboard tracking allocation outcomes, policy verdicts, and matched twin pairs",
            fit: "contain",
          },
        ],
      },
      {
        title: "Coverage collapses before judgment does",
        description: [
          "30.0% of biased outcomes leave no trace anywhere in the decision chain: never flagged by an allocator, never caught by an audit. That share depends heavily on audit capacity, rising to 43.8% when the auditor is overloaded and falling to 18.4% when it isn't.",
          "Decomposing the audit outcome into coverage (was the case reviewed at all?) and judgment (given that it was reviewed, was the bias caught?) shows the effect is driven almost entirely by coverage. The auditor doesn't get worse at its job under pressure; it simply reviews less of the queue.",
        ],
        media: [
          {
            type: "image",
            src: "/PolicyTown/chart_catch_rate.png",
            alt: "Chart showing coverage collapsing under audit load while judgment quality on reviewed cases stays flat",
            fit: "contain",
          },
        ],
      },
      {
        title: "A queueing fix, and honest limits",
        description: [
          "A follow-up experiment reordering the audit queue by estimated risk, prioritizing decisions whose rationale names a protected attribute or that end in denial, instead of first-come-first-served, recovers most of the lost coverage under the same capacity constraint (65.6% → 91.7%, p = 0.028). Catch-rate and silent-bias-rate gains point the same direction but aren't statistically confirmed at this sample size.",
          "The study is transparent about its limits: one model (GPT-4o-mini), modest sample sizes, no adversarial replication, and a pipeline topology chosen to match a specific external benchmark rather than to represent all deployed multi-agent systems. The simulator, experiment runners, and full raw results, including seed-level integrity checks, are public on GitHub.",
        ],
      },
    ],
  },
  {
    slug: "ipheromone",
    title: "IPheromone",
    eyebrow: "Wearable Ambient Intelligence",
    year: "2026",
    status: "Winner of the Connect track at MIT Hard Mode: Hardware AI Hackathon",
    summary:
      "A wearable social matching system that uses voice interviews, agent-to-agent compatibility checks, scent release, and haptic feedback to help people find meaningful connections.",
    tagline:
      "An AI companion that turns compatibility into scent, rhythm, and proximity.",
    preview: {
      type: "image",
      src: "/IPheromone/IntroPick.jpeg",
      alt: "Intro image for IPheromone",
    },
    hero: {
      type: "video",
      src: "/IPheromone/IPheromone.mp4",
      alt: "IPheromone demo video",
      poster: "/IPheromone/HeroPick.jpeg",
    },
    tags: ["Hackathon", "Wearables", "AI Agents", "Physical Computing"],
    links: [
      {
        label: "View demo video",
        href: "/IPheromone/IPheromone.mp4",
      },
      {
        label: "View GitHub repo",
        href: "https://github.com/Polpii/IPheromone",
      },
    ],
    highlights: [
      "Builds user profiles through a voice interview and maps personality to a scent signature.",
      "Runs agent-to-agent compatibility conversations instead of relying on swipe-based interaction.",
      "Combines a web app, Raspberry Pi wearable, and a scent bridge into a single social computing system.",
      "Won the Connect track at MIT Hard Mode in 2026.",
    ],
    sections: [
      {
        title: "Core interaction",
        description: [
          "IPheromone imagines a social interface that stays mostly out of sight. Rather than asking people to check a phone, the system interviews them by voice, builds a richer profile, and quietly scans for meaningful matches in the background.",
          "When the system finds a strong match, it signals through scent and a heartbeat-like haptic pattern. The whole interaction is meant to feel ambient, embodied, and low-friction.",
        ],
        media: [
          {
            type: "video",
            src: "/IPheromone/IPheromone.mp4",
            alt: "IPheromone demo video",
          },
          {
            type: "image",
            src: "/IPheromone/Object.jpeg",
            alt: "Close-up image of the IPheromone object",
          },
        ],
      },
      {
        title: "System architecture",
        description: [
          "According to the repository, the project has three main pieces: a Next.js web app for profiles and agent logic, a Raspberry Pi wearable client for voice and physical feedback, and a scent bridge that translates web requests into diffuser commands.",
          "This split is one of the strongest parts of the project: the intelligence is distributed across software, hardware, and atmosphere rather than trapped inside a single screen.",
        ],
        media: [
          {
            type: "image",
            src: "/IPheromone/HeroPick.jpeg",
            alt: "Prototype hero shot for IPheromone",
          },
          {
            type: "image",
            src: "/IPheromone/Winner.jpeg",
            alt: "Winner image from MIT Hard Mode for IPheromone",
          },
        ],
      },
    ],
  },
  {
    slug: "second-self",
    title: "Second Self",
    eyebrow: "Augmented Mirror Platform",
    year: "2021",
    status: "Platform for recreational, medical, and educational augmented mirror experiences",
    summary:
      "An augmented mirror platform that overlays interactive applications on a live reflection using depth sensing, pose estimation, and spatial alignment.",
    tagline:
      "Turning the mirror into a responsive mixed-reality platform for learning and movement.",
    preview: {
      type: "image",
      src: "/SecondSelf/secondselfTeaser.jpeg",
      alt: "Preview image for Second Self",
    },
    hero: {
      type: "image",
      src: "/SecondSelf/secondself.jpeg",
      alt: "Hero image for Second Self",
    },
    tags: ["Augmented Reality", "Pose Estimation", "Mirror Interface", "Education"],
    links: [
      {
        label: "Open project PDF",
        href: "/api/doc/SecondSelf/SecondSelf.pdf",
      },
    ],
    highlights: [
      "Uses a one-way mirror, screen, depth camera, and laptop to create an interactive augmented mirror.",
      "Relies on Intel D435 sensing and Mediapipe pose estimation to align overlays with the user.",
      "Supports application modules for menu navigation, sign language learning, and dance practice.",
      "Treats the mirror as a reusable platform rather than a single-purpose app.",
    ],
    sections: [
      {
        title: "Platform concept",
        description: [
          "Second Self proposes an augmented mirror that can host multiple applications instead of only showing lightweight dashboard widgets. The mirror blends a live reflection with digital overlays that respond to body position and movement.",
          "The ambition is broad but coherent: recreational, medical, and educational modules can all live on top of the same sensing and rendering backbone.",
        ],
        media: [
          {
            type: "image",
            src: "/SecondSelf/architectureDiagram.png",
            alt: "Architecture diagram for Second Self",
            fit: "contain",
          },
        ],
      },
      {
        title: "Sensing and interaction pipeline",
        description: [
          "The platform uses an Intel D435 depth camera to capture the environment and the user, then runs pose estimation to recover body landmarks. Additional modules project those coordinates into reflection space so digital content lines up with the mirror image.",
          "That alignment step is the key design move: it makes the mirror feel less like a screen placed behind glass and more like an interface that lives directly on the body.",
        ],
        media: [
          {
            type: "image",
            src: "/SecondSelf/Signexample.jpeg",
            alt: "Second Self sign language example",
          },
          {
            type: "image",
            src: "/SecondSelf/DanceExample.jpeg",
            alt: "Second Self dance example",
          },
        ],
      },
      {
        title: "Application modules",
        description: [
          "The PDF documents three compelling example applications. A menu lets the user launch modules with dwell-based gesture input. A sign-language module uses pose-based recognition to help people learn a vocabulary of signs. A dance module compares the user against a prerecorded performer and gives immediate feedback.",
          "The folder also includes animated assets for piano and sign experiences, which underline the platform’s focus on guided embodied learning.",
        ],
        media: [
          {
            type: "image",
            src: "/SecondSelf/Sign.gif",
            alt: "Animated sign language module for Second Self",
            fit: "contain",
          },
          {
            type: "image",
            src: "/SecondSelf/Piano.gif",
            alt: "Animated piano module for Second Self",
            fit: "contain",
          },
        ],
      },
    ],
  },
  {
    slug: "finger-spies",
    title: "Finger Spies",
    eyebrow: "1D Role-Play Game",
    year: "2026",
    status: "Built in the MIT 4.043 Design Studio: Interaction Intelligence ecosystem",
    summary:
      "A one-dimensional spy role-play game where players move through a laser corridor while trying to identify the hidden double agent controlling the light.",
    tagline:
      "Minimal interface, maximal tension: one row of pixels, one hidden traitor.",
    preview: {
      type: "image",
      src: "/FingerSpies/HeroPick.png",
      alt: "Preview image for Finger Spies",
    },
    hero: {
      type: "video",
      src: "/FingerSpies/FingerSpies.mp4",
      alt: "Finger Spies demo video",
      poster: "/FingerSpies/HeroPick.png",
    },
    tags: ["Game Design", "p5.js", "Physical Interfaces", "Interaction Design"],
    links: [
      {
        label: "View demo video",
        href: "/FingerSpies/FingerSpies.mp4",
      },
      {
        label: "View GitHub repo",
        href: "https://github.com/Polpii/1DRolePlayGame",
      },
    ],
    highlights: [
      "Turns a single row of pixels into a social deduction game with red-light, green-light timing.",
      "Builds tension through strict 1D interface constraints rather than complex graphics.",
      "Uses clear state-machine logic for selection, play, voting, and win conditions.",
      "Extends the MIT 1D interface design language into a complete role-play system.",
    ],
    sections: [
      {
        title: "Game premise",
        description: [
          "Finger Spies is a spy role-play game played on a one-dimensional interface. Each player advances one pixel at a time while a hidden double agent controls whether the light is safe or lethal.",
          "That setup creates a surprisingly rich social space out of almost nothing: bluffing, hesitation, rhythm, and voting all become legible because the interface is so stripped down.",
        ],
        media: [
          {
            type: "video",
            src: "/FingerSpies/FingerSpies.mp4",
            alt: "Finger Spies gameplay video",
          },
        ],
      },
      {
        title: "Interaction logic",
        description: [
          "The README emphasizes how the project is organized around states and relationships. Player selection, play, vote, and win conditions are all treated explicitly, which keeps the behavior readable and extensible.",
          "That design discipline is one of the strongest aspects of the project: the game feels playful, but its structure is precise.",
        ],
        media: [
          {
            type: "image",
            src: "/FingerSpies/DiagramRules.png",
            alt: "Rules diagram for Finger Spies",
            fit: "contain",
          },
          {
            type: "image",
            src: "/FingerSpies/DesignProcess.png",
            alt: "Design process graphic for Finger Spies",
            fit: "contain",
          },
        ],
      },
      {
        title: "Artifacts and physical framing",
        description: [
          "The local folder includes controller studies, technical drawings, and packaging views that make the project feel like a full interaction-design artifact rather than only a browser prototype.",
          "Using the hero image first and the gameplay video early helps the page communicate that mix of concept, rules, and physical presentation.",
        ],
        media: [
          {
            type: "image",
            src: "/FingerSpies/Controller.png",
            alt: "Controller design for Finger Spies",
            fit: "contain",
          },
          {
            type: "image",
            src: "/FingerSpies/Package.png",
            alt: "Packaging image for Finger Spies",
            fit: "contain",
          },
          {
            type: "image",
            src: "/FingerSpies/TechnicalDrawing.png",
            alt: "Technical drawing for Finger Spies",
            fit: "contain",
          },
        ],
      },
    ],
  },
  {
    slug: "retouche",
    title: "ReTouche: Embodied Representations for Self-Directed Piano Learning",
    eyebrow: "Engagement and HCI",
    year: "2025",
    status: "Accepted at ACM CHI 2026",
    summary:
      "An embodied piano-learning system that projects guidance directly onto a player piano and studies how representation shapes agency and sustained practice.",
    tagline:
      "Keeping learners on the instrument, in the gesture, and inside the feedback loop.",
    preview: {
      type: "image",
      src: "/Retouche/RetoucheTeaser.jpg",
      alt: "Preview image for ReTouche",
    },
    hero: {
      type: "video",
      src: "/Retouche/ReTouche_web.mp4",
      alt: "ReTouche demo video",
      poster: "/Retouche/RetoucheTeaser.jpg",
    },
    tags: ["HCI", "Music Learning", "Embodied Feedback", "AI"],
    links: [
      {
        label: "Open manuscript PDF",
        href: "/api/doc/Retouche/CHI2026_ReTouche.pdf",
      },
    ],
    highlights: [
      "Projects situated, sensorimotor, and social representations directly onto the piano.",
      "Pairs embodied feedback with an AI-based adaptation pipeline from overhead tutorial videos.",
      "Triangulates evidence through comparative observation, longitudinal autoethnography, and an expert focus group.",
    ],
    sections: [
      {
        title: "System",
        description: [
          "ReTouche reframes self-directed piano learning by putting guidance back onto the instrument itself. Projected visuals, moving keys, and control tools work together so learners stay anchored in the embodied task.",
          "The system’s value is not only informational. It changes where attention lives during practice.",
        ],
        media: [
          {
            type: "image",
            src: "/Retouche/DSCF3763.JPG",
            alt: "ReTouche setup in use",
          },
          {
            type: "image",
            src: "/Retouche/RetouchePresentation.png",
            alt: "ReTouche presentation slide",
          },
        ],
      },
      {
        title: "Design evidence",
        description: [
          "The project studies how embodied representations can support agency, attention reorientation, and sustained engagement in learning.",
          "The local assets show both qualitative and quantitative evidence across structured observation, focus groups, and longitudinal use.",
        ],
        media: [
          {
            type: "image",
            src: "/Retouche/CSOResultsRetouche.png",
            alt: "Comparative structured observation results for ReTouche",
            fit: "contain",
          },
          {
            type: "image",
            src: "/Retouche/FocusGroupRetouche.png",
            alt: "Focus group results for ReTouche",
            fit: "contain",
          },
          {
            type: "image",
            src: "/Retouche/LongitudinalStudyResultsRetouche.png",
            alt: "Longitudinal study results for ReTouche",
            fit: "contain",
          },
        ],
      },
      {
        title: "Representation design",
        description: [
          "A major design contribution is the careful differentiation of representation types, and how each one supports a different learning move. The system does not simply show more information; it shapes how the learner interprets and acts on that information.",
        ],
        media: [
          {
            type: "image",
            src: "/Retouche/embodied_representations_features.png",
            alt: "Embodied representations framework for ReTouche",
            fit: "contain",
          },
          {
            type: "image",
            src: "/Retouche/retoucheTeacher.png",
            alt: "Teacher-facing ReTouche view",
          },
          {
            type: "image",
            src: "/Retouche/retoucheLearner.png",
            alt: "Learner-facing ReTouche view",
          },
        ],
      },
    ],
  },
  {
    slug: "hd-emg-ai",
    title: "Deep Learning for Real-Time Neural Drive Decoding",
    eyebrow: "Mechanism and Deep Learning",
    year: "2024",
    status: "Submitted to IEEE Transactions on Neural Systems and Rehabilitation Engineering (TNSRE)",
    summary:
      "A real-time decoding pipeline that predicts continuous finger forces from 224-channel HD-EMG to bridge raw neural signals and useful motor feedback.",
    tagline:
      "From dense muscle signals to interpretable force estimates at real-time latency.",
    preview: {
      type: "image",
      src: "/HDEMG/Arm.png",
      alt: "Preview image for HD-EMG AI project",
    },
    hero: {
      type: "video",
      src: "/HDEMG/demo_S02_FINAL.mp4",
      alt: "HD-EMG AI demo video",
      poster: "/HDEMG/DextrainManipulandum.png",
    },
    tags: ["Neurorehabilitation", "Deep Learning", "HD-EMG", "Biomechanics"],
    links: [
      {
        label: "Open paper draft",
        href: "/api/doc/HDEMG/HDEMG_10_2025.pdf",
      },
      {
        label: "Watch demo video",
        href: "/HDEMG/demo_S02_FINAL.mp4",
      },
    ],
    highlights: [
      "Combines 224-channel HD-EMG with precise force measurement using the Dextrain Manipulandum.",
      "Targets continuous finger-force decoding with latency suitable for biofeedback.",
      "Frames decoding as a translational bridge from raw electrophysiology to assistive interaction.",
    ],
    sections: [
      {
        title: "Measurement platform",
        description: [
          "This project brings together dense muscle sensing and precise force measurement to study continuous finger-force decoding. The instrumentation is a major contribution in itself because it creates the ground truth required for mechanistic modeling.",
        ],
        media: [
          {
            type: "image",
            src: "/HDEMG/DextrainManipulandum.png",
            alt: "Dextrain setup for HD-EMG AI",
            fit: "contain",
          },
          {
            type: "image",
            src: "/HDEMG/Arm.png",
            alt: "HD-EMG sensor placement image",
          },
        ],
      },
      {
        title: "Signal processing and modeling",
        description: [
          "The project explores how high-density EMG can be transformed into continuous estimates of finger force. That makes the signals more interpretable and more actionable for rehabilitation or control contexts.",
          "The overall direction balances predictive accuracy with temporal responsiveness, which is why the real-time framing matters so much.",
        ],
        media: [
          {
            type: "image",
            src: "/HDEMG/MFT.gif",
            alt: "Animated MFT visualization for HD-EMG AI",
            fit: "contain",
          },
          {
            type: "image",
            src: "/HDEMG/FFT.gif",
            alt: "Animated FFT visualization for HD-EMG AI",
            fit: "contain",
          },
        ],
      },
      {
        title: "Current status",
        description: [
          "The materials in the folder position this work as an active research effort aimed at high-fidelity decoding and translational neurorehabilitation use cases.",
        ],
        media: [
          {
            type: "video",
            src: "/HDEMG/demo_S02_FINAL.mp4",
            alt: "HD-EMG AI demo video",
          },
        ],
      },
    ],
  },
  {
    slug: "rhythm-karaoke",
    title: "Rhythm Karaoke: A Novel Method for Rhythmic Imitation of Finger Movements",
    eyebrow: "Measurement and Data",
    year: "2023",
    status: "Accepted at Scientific Reports, Springer Nature (2026)",
    summary:
      "A rhythmic imitation platform for measuring fine motor timing precision with millisecond-level sensitivity and reliable auditory-feedback conditions.",
    tagline:
      "A data-rich timing platform connecting musical structure, imitation, and motor precision.",
    preview: {
      type: "image",
      src: "/RhythmKaraoke/heroPick.JPG",
      alt: "Preview image for Rhythm Karaoke",
    },
    hero: {
      type: "video",
      src: "/RhythmKaraoke/Rhythm Karaoke.mp4",
      alt: "Rhythm Karaoke demo video",
      poster: "/RhythmKaraoke/heroPick.JPG",
    },
    tags: ["Motor Timing", "Measurement", "Music", "Behavioral Research"],
    links: [
      {
        label: "Open paper PDF",
        href: "/api/doc/RhythmKaraoke/CHI_2025.pdf",
      },
      {
        label: "Speech therapy follow-up on arXiv",
        href: "https://arxiv.org/abs/2609.08486",
      },
    ],
    highlights: [
      "Builds a rhythmic imitation platform with adaptive auditory feedback.",
      "Measures timing precision using mean signed asynchrony, variability, and lag-1 autocorrelation.",
      "Provides a reliable behavioral layer that supports downstream AI and rehabilitation work.",
    ],
    sections: [
      {
        title: "Platform",
        description: [
          "Rhythm Karaoke investigates fine motor timing through a rhythmic imitation setup that combines auditory stimuli and finger-tapping measurement. It turns musical structure into a precise experimental tool.",
          "This project matters because it does not only study performance. It produces a reliable metric engine that can support broader modeling work.",
        ],
        media: [
          {
            type: "video",
            src: "/RhythmKaraoke/Rhythm Karaoke.mp4",
            alt: "Rhythm Karaoke video",
          },
        ],
      },
      {
        title: "Study framing",
        description: [
          "The project examines how melody, semantic content, and feedback shape rhythmic precision and user experience. That makes it both a measurement contribution and a design question about what kinds of stimuli best sustain performance.",
        ],
        media: [
          {
            type: "image",
            src: "/RhythmKaraoke/system.jpg",
            alt: "Rhythm Karaoke system setup",
          },
        ],
      },
    ],
  },
];

export function getProjectBySlug(slug: string) {
  return portfolioProjects.find((project) => project.slug === slug);
}

/** Projects sorted by year descending (newest first). */
export const sortedProjects = [...portfolioProjects].sort(
  (a, b) => Number(b.year) - Number(a.year),
);
