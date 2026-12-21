/* 同一瀏覽器的家庭清單。以固定識別碼區分成員，改名不會移動歷史紀錄。 */
const Household = (() => {
  function member(id, name, profile = { conds: [], custom: "" }, history = []) {
    return { id, name, profile, history, reports: [] };
  }

  function load(store) {
    const saved = store.get("cl_household_v1", null);
    if (saved && Array.isArray(saved.people) && saved.people.length &&
        saved.people.every(p => Number.isSafeInteger(p.id) && typeof p.name === "string" &&
          Array.isArray(p.profile?.conds) && typeof p.profile.custom === "string" &&
          Array.isArray(p.history) && Array.isArray(p.reports))) {
      if (!saved.people.some(p => p.id === saved.active)) saved.active = saved.people[0].id;
      return saved;
    }
    const old = store.get("cl_profile", null);
    const history = store.get("cl_history", []);
    const profile = Array.isArray(old?.conds) ? { conds: old.conds, custom: String(old.custom || "") } : undefined;
    return { active: 1, people: [member(1, "", profile, Array.isArray(history) ? history : [])] };
  }

  // 逐項保留明確、可能、未提及三種情況。模糊比對及不完整資料另外標示。
  function classify(r, selected) {
    const groups = { direct: [], possible: [], verify: [], nutrition: [], negated: [], absent: [], unknown: [] };
    for (const h of r.hits) {
      for (const item of h.items) {
        const key = item.guess || r.quality.partial ? "verify" :
          item.maybe ? "possible" : item.nutri ? "nutrition" : "direct";
        const label = item.text === h.name ? h.name : h.name + " · " + item.text;
        if (!groups[key].includes(label)) groups[key].push(label);
      }
    }
    for (const choice of selected) {
      if (!r.hits.some(h => h.key === choice.key && (h.key !== "custom" || h.name === choice.name))) {
        groups[r.quality.poor || choice.skipped ? "unknown" : choice.excluded ? "negated" : "absent"].push(choice.name);
      }
    }
    return groups;
  }

  function metadata(provider, seconds) {
    const ts = Number(seconds) * 1000;
    return { provider, updated: Number.isSafeInteger(ts) && ts > 0 && ts <= Date.now() ? ts : null };
  }
  return { member, load, classify, metadata };
})();
