import assert from "node:assert/strict";
import { test } from "node:test";

import { isSafeMonitorUrl } from "../src/utils/url.ts";

const blocked = {
  "invalid URLs, other protocols and credentials": [
    "not a url",
    "ftp://example.com/",
    "file:///etc/passwd",
    "http://user:pass@example.com/",
  ],
  "local hostnames": [
    "http://localhost/",
    "http://LOCALHOST:8787/",
    "http://localhost./",
    "http://app.localhost/",
    "http://printer.local/",
    "http://printer.local./",
  ],
  "private IPv4 addresses": [
    "http://0.0.0.0/",
    "http://10.0.0.1/",
    "http://100.64.0.1/",
    "http://100.127.255.255/",
    "http://127.0.0.1/",
    "http://169.254.169.254/",
    "http://172.16.0.1/",
    "http://172.31.255.255/",
    "http://192.168.1.1/",
  ],
  "127.0.0.1 written in other formats": [
    "http://2130706433/",
    "http://0x7f.1/",
    "http://127.0.0.1./",
  ],
  "IPv6 addresses": [
    "http://[::1]/",
    "http://[::1]:8787/",
    "http://[fc00::1]/",
    "http://[fd12::1]/",
    "http://[fe80::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[2606:4700:4700::1111]/",
  ],
};

const allowed = {
  "public websites": [
    "https://example.com/",
    "http://example.com:8080/health?full=1",
    "https://example.com./",
  ],
  "domains that start like private IPv6 addresses": [
    "https://fcbarcelona.com/",
    "https://fdic.gov/",
    "https://fe80.com/",
  ],
  "public IPv4 addresses next to private ranges": [
    "http://1.1.1.1/",
    "http://100.63.255.255/",
    "http://100.128.0.1/",
    "http://172.15.0.1/",
    "http://172.32.0.1/",
  ],
};

for (const [name, urls] of Object.entries(blocked)) {
  test(`blocks ${name}`, () => {
    for (const url of urls) {
      assert.equal(isSafeMonitorUrl(url), false, `${url} should be blocked`);
    }
  });
}

for (const [name, urls] of Object.entries(allowed)) {
  test(`allows ${name}`, () => {
    for (const url of urls) {
      assert.equal(isSafeMonitorUrl(url), true, `${url} should be allowed`);
    }
  });
}
