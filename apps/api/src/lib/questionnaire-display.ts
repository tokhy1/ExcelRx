export interface QuestionnaireQuestionLike {
  type?: string | null;
  options?: unknown;
}

/**
 * Convert a stored questionnaire answer value into a human-readable display
 * string using the question's configuration (type + options). This keeps the
 * source of truth in the questionnaire definition rather than the UI.
 *
 * - boolean -> "Yes" / "No"
 * - single_choice -> option label (falls back to raw value)
 * - multiple_choice -> comma-joined option labels
 * - text / number / number_range -> value as-is
 */
export function formatQuestionnaireAnswer(
  question: QuestionnaireQuestionLike,
  rawValue: unknown,
): string {
  if (rawValue === null || rawValue === undefined) return "";

  const type = question.type;

  if (type === "boolean") {
    const isTrue =
      rawValue === true ||
      rawValue === "true" ||
      rawValue === "yes" ||
      rawValue === "Yes";
    return isTrue ? "Yes" : "No";
  }

  const options = Array.isArray(question.options)
    ? (question.options as Array<{ label?: string; value?: unknown }>)
    : [];

  if (type === "multiple_choice") {
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    const labels = values.map((v) => {
      const opt = options.find((o) => String(o.value) === String(v));
      return opt?.label ? String(opt.label) : String(v);
    });
    return labels.length > 0 ? labels.join(", ") : "—";
  }

  if (type === "single_choice" || type === "number_range") {
    const opt = options.find((o) => String(o.value) === String(rawValue));
    if (opt?.label) return String(opt.label);
    if (type === "single_choice") return String(rawValue);
  }

  if (typeof rawValue === "object") {
    try {
      return JSON.stringify(rawValue);
    } catch {
      return String(rawValue);
    }
  }

  return String(rawValue);
}
