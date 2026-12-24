(function () {
  'use strict';
  function renderStorageError() {
    const alert = document.getElementById('adherence-storage-error');
    if (alert) alert.hidden = !(window.MedcheckMigrate && window.MedcheckMigrate.getLastError());
  }
  document.addEventListener('medcheck:storage-error', renderStorageError);
  document.addEventListener('medcheck:doses-changed', renderStorageError);
  document.addEventListener('DOMContentLoaded', renderStorageError);
  document.addEventListener('medcheck:a11y-changed', function () {
    if (window.MedcheckAdherence) window.MedcheckAdherence.renderDashboard();
  });
}());
