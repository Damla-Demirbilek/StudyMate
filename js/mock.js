// Demo mode: used when no API key is set, so the site can be shown offline.
// Answers are ready-made or computed in the browser, and every page labels
// them as demo answers. They are about the sample lecture only.
(() => {
  const sampleDoc = {
    id: 'sample-lecture-2',
    name: 'Sample: Lecture 2, The Five-Step Framework',
    pages: 31,
    course: 'SE421 Prompt Engineering',
    sample: true,
    added: new Date().toISOString(),
    text: [
      '[Page 3] Introduction to the Five-Step Framework. The Five-Step Framework is a structured approach for building strong, consistent and reusable prompts. 1. Task Definition: what do you want the AI to do? 2. Role Assignment: who should the AI act as? 3. Formatting: how should the response be structured? 4. Context: what background information should be included? 5. Refinement: how can we improve and test the prompt?',
      '[Page 4] Step 1: Task Definition means identifying exactly what you want the AI to do, why you want it, and how detailed the result should be. An unclear task leads to random answers. Poor: "Write something about social media." Strong: "Write a 200-word paragraph explaining how social media affects self-esteem among teenagers."',
      '[Page 5] Elements of good task definition: clarity, purpose, audience, length and depth, output type.',
      '[Page 8] Step 2: Role Assignment means defining who the AI should be or what perspective it should take. It changes tone, vocabulary and reasoning. Example: "You are a clinical psychologist. Explain ADHD to a 10-year-old in a compassionate tone."',
      '[Page 9] Why role assignment matters: it gives context and voice, adds professional tone, improves creativity, and keeps team projects consistent. Roles can be combined, e.g. "You are both a scientist and a journalist."',
      '[Page 16] Step 3: Formatting defines how the AI should organize its output: bullet lists, tables, numbered steps, a short paragraph. Formatting improves clarity and makes outputs comparable.',
      '[Page 19] Step 4: Context gives the background, reason or goal of a task: who it is for and why it matters. Types of context: practical, audience, purpose, data or background.',
      '[Page 23] Step 5: Refinement is improving a prompt by testing, observing and adjusting. Techniques: test multiple versions, check for errors and made-up facts, add missing instructions, simplify overly complex prompts, document the final version as a template.',
      '[Page 28] A perfect prompt is not written once; it is designed, tested and improved through iteration.'
    ].join('\n\n')
  };

  const explanations = {
    'few-shot': '## In one sentence\n**Few-shot prompting** means putting a few worked examples of the task inside the prompt so the model copies their pattern.\n\n## Explanation\nA language model continues text. If the prompt shows two or three input → output pairs before the real input, the model infers the format, tone and level of detail from them, without any retraining. Zero-shot gives no examples; one-shot gives one; few-shot gives several.\n\n## Example or analogy\nTo classify reviews, you show: *"Great battery" → positive*, *"Broke in a week" → negative*, then *"Arrived late but works fine" →* and the model completes it. It is like showing a new teaching assistant three graded essays before they grade the rest.\n\n## Common misconception\nMore examples are not always better. Examples that are all similar can bias the model, and long examples use up the context window.\n\n## Check yourself\n1. What is the difference between zero-shot and few-shot prompting?\n2. Why should few-shot examples be varied?\n\n*Answers: zero-shot gives no examples, few-shot gives several; varied examples stop the model from copying one narrow pattern.*',
    'chain of thought': '## In one sentence\n**Chain-of-thought prompting** asks the model to work through intermediate reasoning steps before giving its final answer.\n\n## Explanation\nFor multi-step problems such as arithmetic, planning or logic, asking for the steps makes the model break the problem down instead of jumping to an answer, which usually improves accuracy. It can be triggered with an instruction ("work through it step by step") or by showing examples that include the reasoning.\n\n## Example or analogy\nStudyMate\'s planner asks the model to (1) count days before each exam, (2) weight courses, (3) distribute minutes and (4) place review days, then summarize that reasoning. It is like a maths teacher asking you to show your working.\n\n## Common misconception\nThe written reasoning is not guaranteed to be the real cause of the answer, and it can still contain mistakes, so results should be checked.\n\n## Check yourself\n1. For what kind of task does chain of thought help most?\n2. Name two ways to trigger it.\n\n*Answers: multi-step reasoning tasks; an explicit instruction, or examples that show the reasoning.*',
    'role': '## In one sentence\n**Role assignment** tells the model who to be, such as "You are a university teaching assistant", so its tone, vocabulary and focus match the task.\n\n## Explanation\nThe role is step 2 of the Five-Step Framework. A specific role works better than a generic one: "an experienced data-structures instructor" gives more focused answers than "an expert".\n\n## Example or analogy\n"You are a clinical psychologist. Explain ADHD to a 10-year-old in a compassionate tone." It is like asking the same question to a doctor and to a journalist: both know the topic, but they answer differently.\n\n## Common misconception\nA role does not give the model new knowledge; it changes how the model uses what it already knows.\n\n## Check yourself\n1. Why is a specific role better than "an expert"?\n2. Can roles be combined?\n\n*Answers: it sets clearer expectations for tone and depth; yes, e.g. "a scientist and a journalist".*'
  };

  const summariesV1 = {
    short: 'The lecture introduces the **Five-Step Framework**, a repeatable way to design prompts that give consistent, useful results. A prompt starts with **Task Definition**, which states exactly what the AI should do, for whom and at what length, because vague tasks produce random answers. **Role Assignment** then tells the model which perspective to take, which changes its tone, vocabulary and reasoning. Formatting and Context make the output structured and relevant to a real audience and purpose. Finally, Refinement treats prompt writing as an iterative process: test several versions, check facts, add missing instructions and save the best version as a reusable template. The central message is that good prompts are designed and tested, not written once.',
    detailed: '## The Five-Step Framework\nA structured method for writing prompts that are **consistent** and **reusable**. The five steps are task, role, format, context and refinement.\n\n## Step 1: Task Definition\nState exactly **what** the AI should do, **why**, and **how detailed** the result should be. Example: "Write a 200-word paragraph explaining how social media affects self-esteem among teenagers."\n\n## Step 2: Role Assignment\nTell the AI **who to be**. A role changes tone, vocabulary and reasoning. Roles can be combined, such as scientist and journalist.\n\n## Step 3: Formatting\nDefine the **structure** of the answer: bullets, tables, numbered steps or a word limit. This makes outputs readable and comparable.\n\n## Step 4: Context\nAdd **audience**, **purpose** and **background data** so the answer fits its real use instead of being generic.\n\n## Step 5: Refinement\nImprove the prompt by **testing versions**, checking for made-up facts, adding missing instructions and documenting the final template.\n\n## Key terms\n- **Task definition**: the precise, measurable statement of what the AI must produce.\n- **Role assignment**: the persona or perspective the AI adopts.\n- **Formatting**: instructions on output structure.\n- **Context**: audience, purpose and background information.\n- **Refinement**: iterative testing and improvement of a prompt.',
    bullets: '- The Five-Step Framework is a structured way to build consistent, reusable prompts.\n- Step 1, Task Definition: say exactly what the AI should do, why, and in how much detail.\n- Vague tasks such as "write something about social media" produce random answers.\n- Good tasks have clarity, purpose, audience, length and an output type.\n- Step 2, Role Assignment: tell the AI who to be; it changes tone and vocabulary.\n- Roles can be combined, for example scientist and journalist.\n- Step 3, Formatting: define structure such as bullets, tables or word limits.\n- Step 4, Context: add audience, purpose and background data.\n- Step 5, Refinement: test versions, check facts, add missing instructions.\n- Save the best prompt as a reusable template.\n- Prompts are designed, tested and improved, not written once.',
    exam: '## Must-know definitions\n- **Task definition**: what the AI should do, why, and how detailed.\n- **Role assignment**: who the AI should act as.\n- **Formatting**: how the output is structured.\n- **Context**: audience, purpose, background data.\n- **Refinement**: test, observe, adjust, document.\n\n## Lists and frameworks to memorize\n- Five steps, in order: Task, Role, Format, Context, Refinement.\n- Elements of a good task: clarity, purpose, audience, length/depth, output type.\n- Types of context: practical, audience, purpose, data/background.\n- Refinement techniques: test versions, check errors, add instructions, simplify, document.\n\n## Easy-to-confuse pairs\n- Task (what to do) vs Context (why and for whom).\n- Role (who speaks) vs Audience (who listens).\n- Formatting (structure) vs Refinement (iteration).\n\n## 5 likely exam questions\n1. List the five steps of the framework in order.\n2. Rewrite "Tell me about stress management" as a well-defined task.\n3. How does assigning a role change an AI\'s output? Give an example.\n4. Name the four types of context and give one example of each.\n5. Describe two refinement techniques and when you would use them.'
  };

  // The same summaries in the v2 format, with page references.
  const summariesV2 = {
    short: 'The lecture introduces the **Five-Step Framework**, a repeatable way to design prompts that give consistent, useful results. A prompt starts with **Task Definition**, which states exactly what the AI should do, for whom and at what length, because vague tasks produce random answers. Role Assignment then tells the model which perspective to take, which changes its tone, vocabulary and reasoning. Formatting and Context make the output structured and relevant to a real audience and purpose. Finally, **Refinement** treats prompt writing as an iterative process: test several versions, check facts, add missing instructions and save the best version as a template. Good prompts are designed and tested, not written once. (pp. 3, 4, 8, 23, 28)',
    detailed: '## The Five-Step Framework (p. 3)\nA structured method for writing prompts that are **consistent** and **reusable**: task, role, format, context and refinement.\n\n## Step 1: Task Definition (pp. 4–5)\nState **what** the AI should do, **why**, and **how detailed** the result should be. A good task has clarity, purpose, audience, length and an output type. Example: "Write a 200-word paragraph explaining how social media affects self-esteem among teenagers."\n\n## Step 2: Role Assignment (pp. 8–9)\nTell the AI **who to be**. A role changes tone, vocabulary and reasoning, and roles can be combined, such as scientist and journalist.\n\n## Step 3: Formatting (p. 16)\nDefine the **structure** of the answer: bullets, tables, numbered steps or a word limit. This makes outputs readable and comparable.\n\n## Step 4: Context (p. 19)\nAdd **audience**, **purpose** and **background data** so the answer fits its real use. The four types are practical, audience, purpose and data context.\n\n## Step 5: Refinement (pp. 23, 28)\nImprove the prompt by **testing versions**, checking for made-up facts, adding missing instructions, simplifying, and documenting the final template.\n\n## Key terms\n- **Task definition**: the precise, measurable statement of what the AI must produce.\n- **Role assignment**: the persona or perspective the AI adopts.\n- **Formatting**: instructions on output structure.\n- **Context**: audience, purpose and background information.\n- **Refinement**: iterative testing and improvement of a prompt.',
    bullets: '- The Five-Step Framework is a structured way to build consistent, reusable prompts. (p. 3)\n- Task Definition says exactly what the AI should do, why, and in how much detail. (p. 4)\n- Vague tasks such as "write something about social media" produce random answers. (p. 4)\n- Good tasks have clarity, purpose, audience, length and an output type. (p. 5)\n- Role Assignment tells the AI who to be; it changes tone and vocabulary. (p. 8)\n- Roles can be combined, for example scientist and journalist. (p. 9)\n- Formatting defines structure such as bullets, tables or word limits. (p. 16)\n- Context adds audience, purpose and background data. (p. 19)\n- Refinement means testing versions, checking facts and adding missing instructions. (p. 23)\n- The best prompt is saved as a reusable template. (p. 23)\n- Prompts are designed, tested and improved, not written once. (p. 28)',
    exam: '## Must-know definitions\n- **Task definition**: what the AI should do, why, and how detailed. (p. 4)\n- **Role assignment**: who the AI should act as. (p. 8)\n- **Formatting**: how the output is structured. (p. 16)\n- **Context**: audience, purpose, background data. (p. 19)\n- **Refinement**: test, observe, adjust, document. (p. 23)\n\n## Lists and frameworks to memorize\n- Five steps, in order: Task, Role, Format, Context, Refinement. (p. 3)\n- Elements of a good task: clarity, purpose, audience, length/depth, output type. (p. 5)\n- Types of context: practical, audience, purpose, data/background. (p. 19)\n- Refinement techniques: test versions, check errors, add instructions, simplify, document. (p. 23)\n\n## Easy-to-confuse pairs\n- Task vs Context: what to do vs why and for whom. (pp. 4, 19)\n- Role vs Audience: who speaks vs who listens. (pp. 8, 19)\n- Formatting vs Refinement: structure vs iteration. (pp. 16, 23)\n\n## 5 likely exam questions\n1. List the five steps of the framework in order.\n2. Rewrite "Tell me about stress management" as a well-defined task.\n3. How does assigning a role change an AI\'s output? Give an example.\n4. Name the four types of context and give one example of each.\n5. Describe two refinement techniques and when you would use them.'
  };

  const quizBank = [
    { question: 'Which step of the framework answers the question "Who should the AI act as?"', options: ['Task Definition', 'Role Assignment', 'Context', 'Refinement'], answer: 1, explanation: 'Role Assignment defines the persona or perspective the AI takes.', page: 8 },
    { question: 'Why is "Write something about social media" a weak task definition?', options: ['It is too long', 'It names a role', 'It has no audience, purpose or format', 'It asks for a table'], answer: 2, explanation: 'Without audience, purpose or format the model cannot know what a good answer looks like.', page: 4 },
    { question: 'Which instruction is an example of Formatting?', options: ['"You are a data scientist."', '"Return the answer as a table with two columns."', '"This is for first-year students."', '"Test several versions."'], answer: 1, explanation: 'Formatting defines the structure of the output, such as a two-column table.', page: 16 },
    { question: 'Adding "This paragraph will be part of a research paper on AI in education" provides which type of context?', options: ['Practical context', 'Role context', 'Format context', 'Refinement context'], answer: 0, explanation: 'Practical context says where or why the output will be used.', page: 19 },
    { question: 'What is the main idea of Refinement?', options: ['Writing the prompt once carefully', 'Making prompts as long as possible', 'Testing, observing and adjusting a prompt iteratively', 'Removing the role from the prompt'], answer: 2, explanation: 'Refinement is an iterative cycle of testing and improving the prompt.', page: 23 },
    { question: 'Which element is NOT listed as part of good task definition?', options: ['Clarity', 'Audience', 'Output type', 'Temperature'], answer: 3, explanation: 'The lecture lists clarity, purpose, audience, length/depth and output type.', page: 5 },
    { question: 'A student combines "You are both a scientist and a journalist." What technique is this?', options: ['Few-shot prompting', 'Combining multiple roles', 'Output templating', 'Context removal'], answer: 1, explanation: 'Mixing roles makes the prompt more flexible, as shown in the lecture.', page: 9 },
    { question: 'Which refinement technique addresses an AI answer that is too long?', options: ['Add a missing instruction such as a word limit', 'Remove the task', 'Change the role to a journalist', 'Ask the question again unchanged'], answer: 0, explanation: 'Adding a specific instruction like "under 100 words" fixes the length problem.', page: 23 },
    { question: 'What should you do with a prompt once it works well?', options: ['Delete it', 'Document it as a reusable template', 'Share only the output', 'Increase its length'], answer: 1, explanation: 'The lecture recommends saving the final version as a refined template.', page: 23 },
    { question: 'Which pair is ordered correctly in the framework?', options: ['Context before Task', 'Refinement before Formatting', 'Role before Formatting', 'Formatting before Task'], answer: 2, explanation: 'The order is Task, Role, Formatting, Context, Refinement.', page: 3 }
  ];

  const cardBank = [
    { front: 'Five steps of the framework, in order?', back: 'Task Definition, Role Assignment, Formatting, Context, Refinement.', page: 3 },
    { front: 'Task Definition', back: 'Stating exactly what the AI should do, why, and how detailed the result should be.', page: 4 },
    { front: 'Role Assignment', back: 'Telling the AI who to act as; it changes tone, vocabulary and reasoning.', page: 8 },
    { front: 'Formatting', back: 'Instructions for how the output is structured: bullets, table, numbered steps, word limit.', page: 16 },
    { front: 'Context', back: 'Background, audience and purpose that make the answer fit its real use.', page: 19 },
    { front: 'Refinement', back: 'Improving a prompt by testing versions, checking facts and adding missing instructions.', page: 23 },
    { front: 'Five elements of a good task?', back: 'Clarity, purpose, audience, length and depth, output type.', page: 5 },
    { front: 'Four types of context?', back: 'Practical, audience, purpose, and data or background context.', page: 19 },
    { front: 'Why combine roles?', back: 'It makes a prompt more flexible, e.g. analyse as a scientist, then write as a journalist.', page: 9 },
    { front: 'Final step after a prompt works well?', back: 'Document it as a reusable "refined prompt template".', page: 23 }
  ];

  function plan({ exams, minutesPerDay, dates, missed }) {
    const dw = { easy: 1, medium: 1.5, hard: 2 };
    const typed = exams.map(e => ({ ...e, topicList: (e.topics || '').split(',').map(t => t.trim()).filter(Boolean), cursor: 0 }));
    const queue = (missed || []).map(t => ({ ...t, title: t.title.replace(/^(Rescheduled: )?/, 'Rescheduled: ') }));
    const days = dates.map(({ date }) => {
      const tasks = [];
      let left = minutesPerDay;
      while (queue.length && left >= 30) {
        const t = queue.shift();
        const m = Math.min(t.minutes || 45, left);
        tasks.push({ course: t.course, title: t.title, minutes: m, type: t.type || 'learn' });
        left -= m;
      }
      const upcoming = typed
        .map(e => ({ e, until: Math.round((new Date(e.date) - new Date(date)) / 864e5) }))
        .filter(x => x.until >= 1)
        .sort((a, b) => (b.e && dw[b.e.difficulty] / b.until) - (dw[a.e.difficulty] / a.until));
      const reviewDay = upcoming.find(x => x.until === 1);
      if (reviewDay && left >= 30) {
        const m = Math.min(left, Math.max(60, Math.round(minutesPerDay * 0.6)));
        tasks.push({ course: reviewDay.e.course, title: 'Full review and past questions', minutes: m, type: 'review' });
        left -= m;
      }
      for (const x of upcoming) {
        if (left < 30) break;
        if (reviewDay && x === reviewDay) continue;
        const e = x.e;
        const topic = e.topicList.length ? e.topicList[e.cursor++ % e.topicList.length] : 'core chapters';
        const type = x.until <= 4 ? 'practice' : 'learn';
        const m = Math.min(left, x.until <= 4 ? 45 : 60);
        tasks.push({ course: e.course, title: (type === 'practice' ? 'Practice questions: ' : 'Study: ') + topic, minutes: m, type });
        left -= m;
      }
      return { date, tasks };
    });
    return {
      reasoning: 'Demo plan computed in the browser. Courses are weighted by difficulty divided by days left, so closer and harder exams get time first. The last study day before each exam is a review day, and earlier days alternate between learning topics and practice questions.',
      days,
      tips: ['Start each session by recalling yesterday\'s topic from memory before opening your notes.', 'Mix courses within a day; interleaving improves long-term retention.', 'Tick off tasks as you finish them, then use "Reschedule missed tasks" if you fall behind.']
    };
  }

  function coach({ prompt }, version) {
    const p = prompt || '';
    const has = (re) => re.test(p);
    const num = has(/\d/) || has(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
    const scores = {
      task: has(/\b(write|list|explain|summari[sz]e|create|analy[sz]e|compare|generate|describe|design|translate|give|tell|discuss)\b/i) ? (num ? 2 : 1) : 0,
      role: has(/\b(you are|act as|as an? [a-z]+ (expert|teacher|coach|researcher|scientist|psychologist|analyst))/i) ? (has(/you are (a|an) (experienced|senior|clinical|professional|[a-z]+ (teacher|researcher|scientist|analyst|psychologist|coach))/i) ? 2 : 1) : 0,
      format: has(/\b(bullet|table|json|list|paragraph|numbered|steps|columns|sections)\b/i) ? (num ? 2 : 1) : 0,
      context: (has(/\b(for (students|beginners|children|teachers|my|a|an)|audience|so that|purpose|will be used|because)\b/i) ? 1 : 0) + (p.length > 220 ? 1 : 0),
      refinement: Math.min(2, (p.match(/\b(do not|don't|avoid|only|must|example|tone|under \d+|no more than|at most)\b/gi) || []).length)
    };
    scores.context = Math.min(2, scores.context);
    const fb = {
      task: scores.task === 2 ? 'The task is clear and measurable.' : 'Add a concrete action and a measurable scope, such as "list five" or "in 150 words".',
      role: scores.role === 2 ? 'The role fits the task.' : 'Start with a specific role, for example "You are a university teaching assistant".',
      format: scores.format === 2 ? 'The output structure is well specified.' : 'Say exactly how the answer should look: bullets, a table with named columns, or a word limit.',
      context: scores.context === 2 ? 'Audience and purpose are both clear.' : 'State who the answer is for and where it will be used.',
      refinement: scores.refinement === 2 ? 'Good use of constraints.' : 'Add constraints such as tone, things to avoid, or a short example of a good answer.'
    };
    const improved = [
      'You are an experienced university teaching assistant.',
      '',
      'Task: ' + p.trim().replace(/\s+/g, ' '),
      '',
      'Audience and purpose: [who will read this] [what they will use it for].',
      '',
      'Format: Answer in 5 bullet points, each under 25 words, followed by a one-sentence summary.',
      '',
      'Constraints: Use a clear, supportive tone. Only include information you are confident is accurate; if unsure, say so.'
    ].join('\n');
    // v2 asks for the words that earned each score.
    const quote = (re) => { const m = p.match(re); return m ? m[0] : 'none'; };
    const evidence = {
      task: quote(/\b(write|list|explain|summari[sz]e|create|analy[sz]e|compare|generate|describe|design|translate|give|tell|discuss)\b[^.]{0,40}/i),
      role: quote(/(you are|act as)[^.]{0,40}/i),
      format: quote(/[^.]{0,20}\b(bullet|table|json|list|paragraph|numbered|steps|columns|sections)\b[^.]{0,20}/i),
      context: quote(/\b(for (students|beginners|children|teachers|my|a|an)|audience|so that|purpose|will be used|because)\b[^.]{0,30}/i),
      refinement: quote(/\b(do not|don't|avoid|only|must|example|tone|under \d+|no more than|at most)\b[^.]{0,30}/i)
    };
    return {
      scores, feedback: fb, ...(version >= 2 ? { evidence } : {}),
      changes: ['Added a specific role.', 'Kept your original request as the task.', 'Added audience and purpose placeholders to fill in.', 'Defined the output format and length.', 'Added tone and accuracy constraints.'],
      improved_prompt: improved
    };
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shuffleNote = '> **Demo mode:** this is a sample answer about the sample lecture. Add a Gemini API key in Settings to use your own material.\n\n';

  // v1 prompts did not ask for a page number.
  const withoutPage = (item) => { const copy = { ...item }; delete copy.page; return copy; };

  async function respond(id, inputs, version = 2) {
    await wait(400 + Math.random() * 500);
    const isSample = inputs.text === sampleDoc.text;
    switch (id) {
      case 'summarize': {
        const set = version >= 2 ? summariesV2 : summariesV1;
        const body = set[inputs.mode] || set.short;
        return isSample ? body : shuffleNote + body;
      }
      case 'quiz': {
        const qs = quizBank.slice(0, Math.min(inputs.count || 5, quizBank.length));
        return JSON.stringify({ questions: version >= 2 ? qs : qs.map(withoutPage) });
      }
      case 'flashcards': {
        const cs = cardBank.slice(0, Math.min(inputs.count || 10, cardBank.length));
        return JSON.stringify({ cards: version >= 2 ? cs : cs.map(withoutPage) });
      }
      case 'explain': {
        const key = Object.keys(explanations).find((k) => (inputs.concept || '').toLowerCase().includes(k));
        if (key) {
          const text = explanations[key];
          return version >= 2 ? text.replace(/\n\n\*Answers: (.*)\*$/s, '\n\n## Answers\n$1') : text;
        }
        return `> **Demo mode:** ready-made explanations exist only for ${Object.keys(explanations).map((k) => '"' + k + '"').join(', ')}. Add a Gemini API key in Settings to explain any concept.\n\n## In one sentence\n**${inputs.concept}** would be defined here in one sentence.\n\n## Explanation\nThe real answer explains the idea at the level you chose.\n\n## Example or analogy\nOne concrete example or everyday analogy.\n\n## Common misconception\nOne mistake students often make about this concept.\n\n## Check yourself\n1. What is ${inputs.concept} in your own words?\n2. Where would you use it?`;
      }
      case 'planner':
        return JSON.stringify(plan(inputs));
      case 'coach':
        return JSON.stringify(coach(inputs, version));
      case 'sourceQueries': {
        const t = (inputs.topic || '').trim();
        return JSON.stringify({ queries: [t, t + ' review', t + ' empirical study'], key_concepts: t.split(/\s+/).slice(0, 4) });
      }
      case 'sourceRank': {
        const sorted = [...inputs.works].sort((a, b) => (b.citations || 0) - (a.citations || 0));
        return JSON.stringify({
          ranked: sorted.map((w, i) => ({ id: w.id, relevance: i < 3 ? 'high' : i < 7 ? 'medium' : 'low', why: 'Demo mode ranks by citation count; with an API key the model judges relevance from the abstract.' })),
          reading_path: 'Demo mode ranks by citation count only. Start with the most cited work for an overview, then move to the newer papers.'
        });
      }
      case 'freeform':
        return '**Demo mode.** No language model is connected, so this prompt was not actually run. Add a Gemini API key in Settings to compare real answers.';
      default:
        return 'Demo mode.';
    }
  }

  SM.Mock = { respond, sampleDoc, plan };
})();
