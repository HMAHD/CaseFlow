export const pages = [
  "Overview",
  "All cases",
  "Friday review",
  "Archive",
  "Customers",
  "Change requests",
  "Excel import",
  "Backup & restore",
  "Excel copy",
  "Settings",
] as const;
export const Page = {
  cases: pages.indexOf("All cases"),
  settings: pages.indexOf("Settings"),
  importExcel: pages.indexOf("Excel import"),
  excel: pages.indexOf("Excel copy"),
};
export const sections = [
  "Excel & SharePoint",
  "OneDrive setup",
  "Local update history",
  "About & licence",
] as const;
export const Tab = {
  connection: sections.indexOf("Excel & SharePoint"),
  setup: sections.indexOf("OneDrive setup"),
  history: sections.indexOf("Local update history"),
  about: sections.indexOf("About & licence"),
};
