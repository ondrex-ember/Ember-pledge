// Plural selection by CLDR category (Intl.PluralRules). A language supplies the forms of a noun
// (`{ one, few, other }` ...), not code, so Czech (3 forms), English (2) and later languages with
// other rules (Polish, Slovak, German, French, Hungarian) share one mechanism.

const rulesByTag = new Map();

function rulesFor(tag) {
  let rules = rulesByTag.get(tag);
  if (!rules) {
    rules = new Intl.PluralRules(tag);
    rulesByTag.set(tag, rules);
  }
  return rules;
}

/** CLDR plural category of a count: 'zero' | 'one' | 'two' | 'few' | 'many' | 'other'. */
export function pluralCategory(tag, n) {
  return rulesFor(tag).select(n);
}

/** The form of a noun for a count: `forms[category]`, or `forms.other` when the language lists no such form. */
export function pluralForm(tag, n, forms) {
  return forms[pluralCategory(tag, n)] ?? forms.other;
}

/** The count, a space and the form, e.g. "5 dní". */
export function plural(tag, n, forms) {
  return `${n} ${pluralForm(tag, n, forms)}`;
}
