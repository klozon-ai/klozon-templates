export interface NavItem {
  id?: string;
  label: string;
  href: string;
}

export interface PageAction {
  label: string;
  href: string;
}

export interface PageSectionItem {
  title: string;
  text?: string;
  metric?: string;
  href?: string;
}

export interface PageSection {
  type: string;
  eyebrow?: string;
  heading?: string;
  text?: string;
  image?: string;
  primaryAction?: PageAction;
  secondaryAction?: PageAction;
  items?: PageSectionItem[];
}
