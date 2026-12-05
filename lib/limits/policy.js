// Central policy for the planned per-account limits. Enforcement must use
// atomic, shared storage; these values alone do not restrict requests.
export const LIMITS = Object.freeze({
  projects: 2,
  documentsPerProject: 5,
  uploadsPerDay: 10,
  concurrentUploads: 1,
  chatPerMinute: 5,
  chatPerDay: 50,
  summariesPerDay: 3,
  concurrentSummaries: 1,
  exportPreviewsPerDay: 5,
  concurrentExportPreviews: 1,
  widgetQuestionsPerDay: 50,
});
