"use strict";
fetch("/api/agent/identite").then((r) => r.ok ? r.json() : Promise.reject())
  .then((i) => { if (i.agent.service !== "admin") location.href = "agent.html"; })
  .catch(() => { location.href = "agent.html"; });
