document.getElementById("versionPill").textContent = APP_VERSION;
setUIEnabled(false);
initSectionsState();
setProgress(0, 0);
bindSectionsListDelegationOnce();
bindKamiLiquidPointer(document);
runLayoutSmokeTests();
Promise.resolve(initializeDebugHooks()).catch((err) => {
  console.error(err);
});
window.addEventListener("resize", () => {
  requestAnimationFrame(syncPanelAlignment);
});
