// English texts of the Body and the flame (L1, build 35): the keeper of the fire, the hourly journey of the first 48 hours,
// the flame levels, the overview of the body systems and its sources. WORKING TRANSLATION of working wording: the Czech
// source and this translation have had no medical or legal review (MRD 12.3, 12.6). The texts describe what the cited
// studies reported about groups of people, never what is happening in the body of the user.

import { pluralDays, runLine } from './en-helpers.js';

export const enBody = Object.freeze({
  body: Object.freeze({
    game: Object.freeze({
      heading: 'Keeper of the fire',
      headingNamed: (name) => `${name}, keeper of the fire`,
      intro: 'Small optional steps. Each one you complete adds a little fuel to the flame. Nothing is taken away and nothing is forced.',
      needs: Object.freeze({
        water: 'Drink some water',
        food: 'Eat something small',
        breath: 'Take five slow breaths in and out',
        rest: 'Lie down and rest, even if you do not sleep',
        connection: 'Tell someone close to you',
      }),
      count: (done, total) => `${done} of ${total} done`,
      feelingDone: 'Feeling entry: done.',
      feelingOpen: 'Feeling entry: not yet. You will find it below; it is optional.',
      renewHours: (hours, minutes) => `The needs renew in ${hours} h ${minutes} min.`,
      renewDay: 'The needs renew at midnight.',
      help: 'I need help',
      helpHint: 'Opens the page with the numbers 155 and 112 (Czech emergency numbers) and the risk-day questionnaire.',
      cravingCount: (n) => `Cravings you have waited out: ${n}`,
      cravingPassedNote: (minutes) => `The craving faded after ${minutes} min.`,
      cravingActiveNote: 'A craving is running right now. The flame flickers; nothing is taken away.',
      keeperAlt: (pose) => ({ sit: 'The keeper sits by the fire', refresh: 'The keeper refreshes by the fire', rest: 'The keeper rests by the fire' })[pose],
    }),
    hours: Object.freeze({
      heading: 'The first hours',
      intro: 'The first 48 hours are counted by the hour. It is the hardest beginning, which is exactly why every hour counts.',
      elapsed: (hours, minutes) => `Since the last drink: ${hours} h ${minutes} min`,
      elapsedShort: (hours) => `${hours} h have passed.`,
      chapterOf: (index, total) => `Chapter ${index} of ${total}`,
      nextIn: (name, hours, minutes) => `Next chapter “${name}” in ${hours} h ${minutes} min`,
      dailyIn: (hours, minutes) => `In ${hours} h ${minutes} min you move on to the daily course`,
      stripLabel: (done, total) => `${done} of ${total} hours have passed`,
      stripCaption: (done, total) => `${done} / ${total} h`,
      sceneLabel: 'Scene',
      todayLink: 'The chapter, the time elapsed and the countdown are on Today',
      flameNote: 'The flame is only a game: in the first hours it barely glows, then it flickers and then it catches. It says nothing about your health.',
      daysMode: (days) => `Since the last drink: ${pluralDays(days)}. The first two days are behind you; the Body now runs by days.`,
      phases: Object.freeze({
        dim: 'The flame barely glows',
        flicker: 'The flame flickers',
        rekindle: 'The flame is catching',
      }),
      safety: Object.freeze({
        heading: 'Warning signs',
        text: 'Tremor, seizures, hallucinations or confusion: call 155 or 112 (the emergency numbers of the Czech Republic). Holding on also means asking for help.',
        questionnaire: 'Open the risk-day questionnaire',
      }),
      start: Object.freeze({
        heading: 'When was your last drink?',
        text: 'Enter the time the hours are counted from. You can enter it retroactively, but not in the future. Optional, only for the hourly journey.',
        label: 'Date and time of the last drink',
        save: 'Start the hours',
        saved: 'Time saved. The hours run from the moment you entered.',
        needTime: 'Enter a date and time.',
        errors: Object.freeze({
          future: 'The time must not be in the future.',
          invalid: 'Enter a valid time.',
        }),
        none: 'Without a time, the Body stays by days as it was.',
      }),
      moment: Object.freeze({
        heading: 'How are you right now?',
        intro: 'An optional entry. It is saved with the time and you will see it in Records, in the Feelings section.',
        mood: 'Mood',
        moodNone: 'Do not say',
        symptom: 'Feeling or symptom (in your own words)',
        severity: 'How strong (1–5)',
        notes: 'Note',
        when: 'When (optional, the default is now)',
        errors: Object.freeze({
          future: 'The time must not be in the future.',
          invalid: 'Enter a valid time.',
        }),
        save: 'Save the entry',
        saved: 'Entry saved.',
        failed: 'The entry could not be saved.',
        empty: 'Fill in at least a mood, a feeling or a note.',
      }),
      chapters: Object.freeze({
        embers: Object.freeze({
          name: 'Embers',
          lead: 'The last drink is burning down.',
          scene: 'There is ash around the flame and a cold wind.',
          text: 'The flame barely glows and beginnings tend to be quiet. Small things are enough now: water, food and not being alone with it. The hours that are adding up now count.',
        }),
        storm: Object.freeze({
          name: 'Storm',
          lead: 'The flame flickers. The body is getting used to the silence.',
          scene: 'The wind is rising and the flame presses against the ground.',
          text: 'According to a review study, in people who drank heavily for a long time the first withdrawal symptoms (tremor, sweating, restlessness, insomnia) usually begin to appear from about the sixth hour after the last drink. It may be different for you. You do not have to be heroic about it: if you feel unwell, tell someone.',
        }),
        night: Object.freeze({
          name: 'The long night',
          lead: 'The hours drag and the flame holds.',
          scene: 'It is dark, but the embers still give warmth.',
          text: 'This can be a hard stretch, and time passes slowly in it. Every hour you get through stays in the history. Write down how you feel: you will have it in black and white that it can be done.',
        }),
        peak: Object.freeze({
          name: 'The hardest stretch',
          lead: 'This is the hardest stretch, which is why it counts.',
          scene: 'The flame thrashes, yet it has not gone out.',
          text: 'According to a review study, most withdrawal-related seizures occur within 48 hours of the last drink. It is not about willpower, but about not being alone with it. If you drank for a long time and heavily, keep the contact of a doctor or the emergency number at hand and let someone know about you.',
        }),
        turn: Object.freeze({
          name: 'The turn',
          lead: 'You have the first day and a half behind you.',
          scene: 'The horizon is getting light and the flame is rising.',
          text: 'The flame is catching. Nothing is guaranteed by that and harder moments may still come, but this stretch is yours. In a few hours you move on to the daily course. Give yourself a small reward, just not alcohol.',
        }),
      }),
    }),
    streakLine: (days) => (days > 0 ? `Current streak: ${pluralDays(days)}` : 'You have no current streak yet.'),
    disclaimerHeading: 'Indicative and unverified content',
    disclaimer: Object.freeze([
      'This screen is a game visualisation, not a health meter. It does not show the state of your body and nothing in it can be used for a diagnosis.',
      'The texts summarise what selected studies described in certain groups of people (often small and specific). For you the timing and the extent of changes may differ, or may not appear at all. The content has had no clinical or legal review.',
      'It is not medical advice. The state of the liver, heart, brain and sleep is assessed by a doctor (blood tests, ultrasound or FibroScan, ECG, a sleep examination).',
      'After long and heavy drinking, stopping suddenly can be life-threatening (seizures, delirium). Do not stop on your own without a doctor; in case of a seizure, confusion, hallucinations or severe tremor, call emergency services (155 or 112, the emergency numbers of the Czech Republic).',
    ]),
    avatar: Object.freeze({
      heading: 'Your flame',
      note: 'After the hourly journey the flame grows by the days since the last drink, but at least to the level of the highest milestone you have earned. After a slip it catches again from hours, and the milestones you have earned stay. It is only a game and says nothing about your health.',
      phaseHeading: 'New phase: days',
      phaseEntered: 'The hourly journey is behind you. From now on the flame grows by days and every further day counts towards an upgrade.',
      nextUpgrade: (name, days) => `Next upgrade of the flame: ${name} in ${pluralDays(days)}.`,
      topTier: 'The flame has reached its highest level.',
      alt: (name) => `Flame: ${name}`,
      daysLabel: (days) => `Elapsed: ${pluralDays(days)}`,
      tiers: Object.freeze({
        spark: Object.freeze({ name: 'Spark', text: 'The beginning. Every day adds to the fire.' }),
        ember: Object.freeze({ name: 'Embers' }),
        flame: Object.freeze({ name: 'Little flame' }),
        steady: Object.freeze({ name: 'Steady fire' }),
        bright: Object.freeze({ name: 'Bright fire' }),
        beacon: Object.freeze({ name: 'Beacon' }),
      }),
      run: runLine,
      notes: Object.freeze({
        flame: (name) => `The flame has grown to the level “${name}”.`,
        firewood: 'A basket of firewood lies by the fireplace.',
        fireplace: 'The fireplace is bigger.',
        platform: 'A stone platform has been added by the fireplace.',
        item: (name) => `New in the home: ${name}.`,
      }),
    }),
    systemsHeading: 'What studies describe',
    pageHeading: 'What changes in the body',
    pageSubtitle: 'General information, not a diagnosis',
    sourcesRow: Object.freeze({
      title: 'Sources and method',
      legendHeading: 'What the level of evidence means',
      referencesHeading: 'Sources used',
      methodHeading: 'How the period is chosen',
      method:
        'Which period a system shows depends on the days since the last drink, or on the length of the current run of confirmed days. The texts describe what the studies cited report about groups of people; they do not say what is happening in your body.',
      methodNote: 'Working wording without medical or legal review.',
    }),
    systemsLink: 'Body systems and sources: Progress → Body',
    systemsHoursNote: 'During the first 48 hours the chapters of the hourly journey replace the overview of body systems. You will find them on the Today screen; the overview appears when the hourly journey ends.',
    systemsHoursLink: 'Open Today',
    stageLabel: 'Period',
    evidenceLabel: 'Level of evidence',
    evidence: Object.freeze({
      general: 'Generally known, not verified in the review',
      limited: 'Limited (small or specific studies)',
      mixed: 'Mixed',
      unverified: 'Unverified',
    }),
    sourcesSummary: 'Sources for this period',
    abstractOnly: '(checked against the abstract only)',
    noSources: 'No source; the claim comes from the background material and has not been verified.',
    systems: Object.freeze({
      liver: Object.freeze({
        name: 'Liver',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'The first weeks',
            text: 'After alcohol is stopped, the liver is no longer burdened by further intake and the acute strain starts to ease. How fast and how much depends on how much and for how long a person drank, and on the previous state of the liver.',
          }),
          month1: Object.freeze({
            label: 'Around the first month',
            text: 'In one smaller study of regular drinkers without dependence, liver tests (ALT, GGT) fell after a month without alcohol. These are blood values, not a guarantee that the liver has healed.',
            caveat: 'The study was not randomised and lasted only a month; it did not check whether the changes last.',
          }),
          months3: Object.freeze({
            label: 'Months',
            text: 'Fatty liver and raised liver tests improve over months in many people. This statement comes from the background material and has not been verified. The only reliable way to know the state of the liver is an examination by a doctor.',
            caveat: 'Measured liver stiffness falls after stopping partly because inflammation recedes. That does not have to mean that scarring recedes.',
          }),
          year1: Object.freeze({
            label: 'A year and longer',
            text: 'In advanced liver damage (scarring, cirrhosis) recovery tends to be only partial, but a life without alcohol is one of the most important measures. The risk of liver cancer falls very slowly after drinking stops, over years to decades.',
            caveat: 'Estimates of how fast the risk falls come from a small number of studies and their authors call them preliminary.',
          }),
        }),
      }),
      brain: Object.freeze({
        name: 'Brain',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'The first days and weeks',
            text: 'The brain adapts to life without alcohol. Nervousness, poor sleep, mood swings and strong cravings are common. After long-term heavy drinking withdrawal can be dangerous and belongs under medical supervision.',
          }),
          weeks2: Object.freeze({
            label: 'After two weeks',
            text: 'In one study of hospitalised people with dependence, the volume of grey matter partly returned within the first fourteen days.',
            caveat: 'The cause of the volume changes is not clear and the group was specific.',
          }),
          months: Object.freeze({
            label: 'Months',
            text: 'Imaging studies describe a gradual increase in the thickness of the cerebral cortex: fastest at the beginning, more slowly later.',
            caveat: 'The data come from treated people with dependence, mostly men. Some of them started drinking again and did not reach the long-term follow-up.',
          }),
          months7: Object.freeze({
            label: 'Around the seventh month',
            text: 'In a group that stayed abstinent, after about seven months the thickness of the cortex in most of the regions studied did not differ statistically from people without the disorder. In a few regions differences remained, especially in people with vascular or metabolic problems.',
            caveat: 'A small group. The result does not mean that the brain has returned to its original state.',
          }),
          year1: Object.freeze({
            label: 'A year and longer',
            text: 'There is less data on the longer term. The recovery of the dopamine system (reward receptors) is being studied, but the evidence is small and mixed: one study did not capture recovery during detoxification, another recorded an increase in only a few patients after a year.',
            caveat: 'The claim from the background material about the exact time of receptor recovery was not confirmed.',
          }),
        }),
      }),
      heart: Object.freeze({
        name: 'Heart and blood pressure',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'The first weeks',
            text: 'In withdrawal after heavy drinking, pulse and blood pressure tend to be raised and rhythm disturbances are a risk. If you have a pounding heart, chest pain or shortness of breath, see a doctor.',
          }),
          month1: Object.freeze({
            label: 'Around the first month',
            text: 'In one smaller study of regular drinkers without dependence, blood pressure fell after a month. Pooled analyses of trials show that drinking less lowers blood pressure, more clearly in those who drank a lot.',
            caveat: 'The effect differs from person to person. Blood pressure needs to be measured.',
          }),
          months6: Object.freeze({
            label: 'After half a year',
            text: 'In a randomised study of people with atrial fibrillation who drank regularly, abstinence over six months meant the rhythm disorder returned less often than continued drinking.',
            caveat: 'It concerns a specific group (atrial fibrillation, without dependence) and a six-month follow-up.',
          }),
          year1: Object.freeze({
            label: 'A year and longer',
            text: 'In men with alcohol-related weakening of the heart muscle, an improvement in heart function was described after the first year of abstinence. With advanced scarring the function may not return fully.',
            caveat: 'A small group of patients with severe damage; it does not apply to everyone.',
          }),
        }),
      }),
      gut: Object.freeze({
        name: 'Gut',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'The first days',
            text: 'In some people with long-term heavy drinking the intestinal barrier is more permeable than normal. In one study this was true of just under half of the hospitalised people with dependence.',
            caveat: 'An observational study; not everyone has increased permeability.',
          }),
          weeks3: Object.freeze({
            label: 'Around three weeks',
            text: 'In the same study, permeability in the group with an initially high value matched the controls after about three weeks of abstinence. In these people, however, a higher level of anxiety, depression and craving persisted, and the gut microbiome returned only partly.',
            caveat: 'The microbiome was analysed in a small group only; an observational study cannot prove a cause.',
          }),
          months: Object.freeze({
            label: 'Months',
            text: 'The longer course was not verified in the background material. Claims of a full recovery of the gut flora by a certain day should be taken as unverified.',
          }),
        }),
      }),
      sleep: Object.freeze({
        name: 'Sleep',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'The first weeks',
            text: 'Sleep tends to be disturbed after stopping: trouble falling asleep, broken sleep, vivid dreams. In many people it lasts longer than they would expect.',
          }),
          month1: Object.freeze({
            label: 'After the first month',
            text: 'Improvement tends to be gradual and individual. The claim in the background material that sleep returns to normal within a few weeks was not confirmed in the review; sleep problems can last for months.',
          }),
          months3: Object.freeze({
            label: 'Months',
            text: 'Measurements of brain activity during sleep showed a gradual but only partial recovery over months of abstinence.',
            caveat: 'Small studies; it does not apply to everyone.',
          }),
          year1: Object.freeze({
            label: 'A year and longer',
            text: 'After twelve months of abstinence, brain activity in sleep improved in most of the people studied, but differences remained compared with people without the disorder.',
            caveat: 'A small group of people with earlier severe dependence.',
          }),
        }),
      }),
    }),
  }),
});
