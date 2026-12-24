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

test("a preview beside the live site, with its address, is valid", async () => {
  const preview = { port: 65535, preview_path: "preview/", preview_url: "https://p.example.com/" };
  const { deploy } = await exampleSite((data) => {
    data.deploy = sftpDeploy(preview);
  });
  assert.equal(deploy.sftp.preview_path, "preview");
  assert.equal(deploy.sftp.preview_url, "https://p.example.com");
});

test("broken YAML and unknown fields are bad input", async () => {
  assert.throws(() => parseSite("a: [1"), { exit: 2 });
  assert.match((await problemsOf((data) => Object.assign(data, { extra: 1 }))).join(), /extra/);
});

test("a text that is too long is named by its start and its length", async () => {
  const start = "A fact that begins with these very words";
  const facts = async (text) =>
    problemsOf((data) => {
      data.facts = ["Short", text];
    });
  const [problem] = await facts(start + "x".repeat(300));
  assert.match(problem, /^facts\.1: /);
  assert.ok(problem.endsWith(` ("${start}…", 340 characters)`), problem);
  const unknown = await problemsOf((data) => {
    data.site.language = "x".repeat(40);
  });
  assert.ok(unknown.length > 0 && !unknown.join().includes("…"), unknown.join());
  assert.doesNotMatch((await problemsOf((data) => delete data.site)).join(), /…/);
});

const cases = {
  "a kind of business that schema.org does not have": (data) => {
    data.business.type = "Bakary";
  },
  "a place without an address or a region": (data) => delete data.business.serves,
  "a shop that is also online, without a place": (data) => {
    data.business = { trade: "x", type: ["OnlineStore", "Bakery"] };
  },
  "an hour that no clock shows": (data) => {
    data.business.hours = [{ days: ["Monday"], opens: "24:10", closes: "08:00" }];
  },
  "a decision on a page that does not exist": (data) => {
    data.decisions.colour.page = "/colours/";
  },
  "a decision of psychology without its proof": (data) => delete data.decisions.psychology.words,
  "a path without a final slash": (data) => {
    data.pages[1].path = "/details";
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
  "a site without a home page": (data) => {
    data.pages[0].path = "/home/";
  },
  "a page in the place of the error page": (data) => {
    data.pages[1].path = "/404/";
  },
  "the home page as a legal page": (data) => {
    data.legal.privacy_page = "/";
  },
  "a title with only spaces": (data) => {
    data.site.title = "  ";
  },
  "a port that does not exist": (data) => {
    data.deploy = sftpDeploy({ port: 65536 });
  },
  "something that is not an address": (data) => {
    data.site.url = "https:///";
  },
  "the free address of another Worker": (data) => {
    data.deploy.custom_domain = false;
    data.site.url = "https://other.someone.workers.dev";
  },
  "an address that only starts like the free one": (data) => {
    data.deploy.custom_domain = false;
    data.site.url = "https://test-site.example.com";
  },
  "a preview around the backups": (data) => {
    const preview = { preview_path: "home", preview_url: "https://p.example.com" };
    data.deploy = sftpDeploy({ state_path: "home/state", ...preview });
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

test("the kind of business is one or several, and an online one needs no place", async () => {
  const typeOf = async (business) =>
    (await exampleSite((data) => Object.assign(data, { business: { trade: "x", ...business } }))).business
      .type;
  assert.deepEqual(await typeOf({ type: "OnlineStore" }), ["OnlineStore"]);
  const day = { days: ["Monday", "Tuesday"], opens: "08:00", closes: "14:00" };
  assert.ok(await typeOf({ type: "Bakery", serves: ["x", "y"], hours: [day, { ...day, opens: "15:00" }] }));
  assert.deepEqual(await typeOf({ type: ["Bakery", "CafeOrCoffeeShop"], serves: ["x"] }), [
    "Bakery",
    "CafeOrCoffeeShop",
  ]);
});
