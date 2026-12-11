/** Visible text pulled from a public page. Always untrusted data. */
export interface PageText {
  readonly title: string;
  readonly description: string;
  readonly headings: readonly string[];
  readonly body: string;
}
