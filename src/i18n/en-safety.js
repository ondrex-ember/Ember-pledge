// English texts of the risk-day questionnaire (L1, build 35). WORKING TRANSLATION of working wording: neither the Czech
// source nor this translation has had a medical or legal review (MRD 12.3, 12.6), and the translation was not reviewed by a
// native-speaking clinician. The emergency numbers are those of the Czech Republic (155 ambulance, 112 European emergency
// number, 116 123 psychological crisis line) and are named as such; a version for another region needs its own numbers.

export const enSafety = Object.freeze({
  risk: Object.freeze({
    heading: 'Risk-day questionnaire',
    badge: 'Test version',
    intro:
      'A short questionnaire about how you feel. It is indicative: it makes no diagnosis, does not replace an examination or a doctor’s advice, and an answer of “no” does not rule out a need for care. Filling it in is voluntary and the answers stay on this device only.',
    testNote: 'The questions and the rules of the recommendation are a working draft for testing and have had no medical review.',
    emergency:
      'In case of seizures, hallucinations, confusion, severe chest pain or other serious symptoms, do not wait for the questionnaire and call emergency services: 155 or 112 (the emergency numbers of the Czech Republic).',
    groups: Object.freeze({
      urgent: 'Serious symptoms',
      symptom: 'Further symptoms',
      context: 'Circumstances',
    }),
    answers: Object.freeze({ yes: 'Yes', no: 'No', unknown: 'Not sure' }),
    questions: Object.freeze({
      seizure: 'Have you had a seizure or a fit (loss of consciousness, shaking of the whole body)?',
      hallucinations: 'Do you see, hear or feel things that other people say are not there?',
      confusion: 'Are you confused: you do not know where you are or what day it is, or other people cannot understand you?',
      chest: 'Do you have severe chest pain, severe shortness of breath or a feeling that you might faint?',
      vomit_blood: 'Are you vomiting blood or passing black, tarry stools?',
      self_harm: 'Are you thinking of hurting yourself or that you no longer want to live?',
      tremor: 'Do you have a marked tremor of the hands or the body?',
      sweating: 'Are you sweating heavily, or do you have chills or a fever?',
      heartbeat: 'Do you have a fast or irregular pulse, or a pounding heart?',
      nausea: 'Do you feel very sick, are you vomiting or unable to keep fluids down?',
      anxiety: 'Do you feel severe anxiety or restlessness, or cannot sleep at all?',
      sensory: 'Is light or sound unbearable, or do you have a tingling or itching feeling on your skin?',
      headache: 'Do you have a severe headache?',
      heavy_daily: 'Before you stopped, did you drink every day or in large amounts?',
      past_complications: 'Have you ever had a seizure, delirium or another severe complication when you stopped drinking?',
      support_available: 'Is there someone nearby right now who can help you or call for help?',
    }),
    submit: 'Show the recommendation',
    missing: 'Please answer all the questions. “Not sure” is also an answer.',
    saved: 'The questionnaire is saved.',
    failed: 'The questionnaire could not be saved.',
    resultHeading: 'Indicative recommendation',
    result: Object.freeze({
      urgent:
        'Your answers point to possibly serious symptoms. Do not wait: call emergency services, 155 or 112 (the emergency numbers of the Czech Republic). Do not stay alone and do not travel anywhere alone.',
      contact:
        'Some of the answers may relate to problems that are best discussed with a doctor soon. We recommend contacting a doctor today (a general practitioner, an outpatient clinic or an out-of-hours medical service). If the symptoms get worse, call 155 or 112.',
      advice:
        'Based on your answers, it is advisable to discuss stopping alcohol with a doctor or another health professional, ideally before any symptoms appear. After long-term drinking, stopping suddenly can be dangerous.',
      none:
        'Based on your answers, you are not reporting any of the listed symptoms or risk circumstances right now. That does not rule out a need for care: if anything gets worse or you are worried, contact a doctor. In the first days after stopping, your condition can change quickly.',
    }),
    selfHarm:
      'Take thoughts of self-harm seriously: call 112 or the Czech crisis line for psychological first aid, 116 123, and be with someone you trust.',
    noSupport: 'Try to have someone close with you, or at least available by phone.',
    noSupportNone: 'It is good to have someone at hand whom you can call.',
    disclaimer:
      'Indicative information, not a diagnosis or medical advice; a negative result does not rule out a need for care. Test wording without medical review.',
    historyHeading: 'Earlier questionnaires',
    historyEmpty: 'No questionnaire yet.',
    historyRow: (when, recommended) =>
      `${when}: ${recommended ? 'contacting a doctor was recommended' : 'no recommendation to contact a doctor'}`,
    again: 'Fill in again',
    remove: 'Delete',
    removeConfirm: 'Really delete?',
    removeCancel: 'Keep',
    removed: 'The questionnaire record has been deleted.',
    card: Object.freeze({
      heading: 'Do you feel unwell after stopping?',
      text: 'A short indicative questionnaire helps you decide whether to contact a doctor.',
      promptText:
        'In the first days after stopping alcohol, problems are more common and can be serious. The questionnaire helps you decide whether to contact a doctor.',
      link: 'Fill in the questionnaire',
    }),
    warnings: Object.freeze({
      heading: 'Notices on risk days',
      intro: 'An informational reminder of the questionnaire in the first three days of a streak. It is off by default.',
      enabled: 'Turn on informational notices',
      riskDay: 'Offer the questionnaire in the first three days of a streak',
      streak: 'Tell me when the streak reaches the thresholds I chose',
      thresholds: 'Streak thresholds in days (separated by commas)',
      thresholdsSave: 'Save the thresholds',
      thresholdsInvalid: 'Enter the thresholds as whole numbers of days, for example 7, 30, 100.',
      saved: 'The notice settings are saved.',
    }),
  }),
});
