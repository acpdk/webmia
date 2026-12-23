import assert from "node:assert/strict";
import { test } from "node:test";
import { legalWarnings } from "../src/legal/index.js";
import { parseSite } from "../src/site-file.js";
import { exampleSite, sftpDeploy, siteSource } from "./support/site.js";

async function problemsOf(change) {
  const source = await siteSource(change);
  try {
    parseSite(source);
    return [];
  } catch (cause) {
    assert.equal(cause.exit, 2);
    return cause.data.problems;
  }
}

test("the example is valid and gets its defaults", async () => {
  const site = await exampleSite((data) => {
    data.deploy = sftpDeploy();
  });
  assert.equal(site.pages[0].index, true);
  assert.equal(site.deploy.sftp.port, 22);
});

test("broken YAML and unknown fields are bad input", async () => {
  assert.throws(() => parseSite("a: [1"), { exit: 2 });
  assert.match((await problemsOf((data) => Object.assign(data, { extra: 1 }))).join(), /extra/);
});

const cases = {
  "a path without a final slash": (data) => {
    data.pages[1].path = "/classes";
  },
  "a path that climbs": (data) => {
    data.pages[1].path = "/../x/";
  },
  "two pages with one path": (data) => {
    data.pages[1].path = "/";
  },
  "a site address with a path": (data) => {
    data.site.url = "https://www.example.com/shop";
  },
  "a site address without HTTPS": (data) => {
    data.site.url = "http://www.example.com";
  },
  "a script as the main action": (data) => {
    data.strategy.primary_action.href = "javascript:alert(1)";
  },
  "an unknown language tag": (data) => {
    data.site.language = "english please";
  },
  "a country name in place of its code": (data) => {
    data.legal.operator_country = "Mexico";
  },
  "a code that is no country": (data) => {
    data.legal.audience = ["MX", "UK"];
  },
  "a free address that is not the Worker's": (data) => {
    data.deploy.custom_domain = false;
  },
  "a privacy page that is not in the site": (data) => {
    data.legal.privacy_page = "/none/";
  },
  "one page for both legal texts": (data) => {
    data.legal.notice_page = "/privacy/";
  },
  "the root as the remote folder": (data) => {
    data.deploy = sftpDeploy({ remote_path: "/" });
  },
  "a remote folder that climbs": (data) => {
    data.deploy = sftpDeploy({ remote_path: "public/../.." });
  },
  "backups inside the public folder": (data) => {
    data.deploy = sftpDeploy({ state_path: "public/backups" });
  },
  "backups around the public folder": (data) => {
    data.deploy = sftpDeploy({ remote_path: "home/public", state_path: "home" });
  },
  "absolute and relative remote folders together": (data) => {
    data.deploy = sftpDeploy({ remote_path: "/home/x/public", state_path: "state" });
  },
  "a preview inside the live site": (data) => {
    data.deploy = sftpDeploy({ preview_path: "public/preview", preview_url: "https://p.example.com" });
  },
  "a preview folder without its address": (data) => {
    data.deploy = sftpDeploy({ preview_path: "preview" });
  },
};

for (const [name, change] of Object.entries(cases)) {
  test(`refuses ${name}`, async () => {
    assert.notEqual((await problemsOf(change)).length, 0);
  });
}

test("any country can be the operator or the audience", async () => {
  const site = await exampleSite((data) => {
    data.legal.operator_country = "KE";
    data.legal.audience = ["JP", "BR", "US"];
  });
  assert.match(legalWarnings(site)[0], /KE.*JP, BR, US/);
});

test("the legal warning goes away only after a professional review", async () => {
  const reviewed = await exampleSite((data) => {
    data.legal.reviewed_by_professional = true;
  });
  assert.equal(legalWarnings(await exampleSite()).length, 1);
  assert.equal(legalWarnings(reviewed).length, 0);
  const example = await exampleSite((data) => {
    data.content = "example";
  });
  assert.equal(legalWarnings(example).length, 0);
});
