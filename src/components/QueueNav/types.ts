/** One item in a QueueNav list. */
export interface QueueNavItem {
  id: number | string;
  /** what the item is called on screen, e.g. "OP-21166" */
  label: string;
  /** a note beside the label in the list, e.g. the account */
  note?: string;
}

/** What screen readers hear; each default is built from QueueNav's itemNoun. */
export interface QueueNavLabels {
  /** the button that opens the list: "OP-21166, 3 of 491. Open the list" */
  list?: (current: QueueNavItem, position: number, count: number) => string;
  /** the up chevron: "Previous opportunity, OP-21165" */
  previous?: (item: QueueNavItem) => string;
  /** the down chevron: "Next opportunity, OP-21167" */
  next?: (item: QueueNavItem) => string;
}
