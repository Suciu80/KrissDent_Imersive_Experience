import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { hoursForLocale, mapsHref, planVenueContact, readFacebookUrl, telephoneHref } from "./venue-contact";

const hours = {
  ro: "Luni – Joi: 15:00 – 00:00\nVineri – Sâmbătă: 15:00 – 02:00\nDuminică: 12:00 – 00:00",
  en: "Monday – Thursday: 15:00 – 00:00\nFriday – Saturday: 15:00 – 02:00\nSunday: 12:00 – 00:00",
  hu: "Hétfő – Csütörtök: 15:00 – 00:00\nPéntek – Szombat: 15:00 – 02:00\nVasárnap: 12:00 – 00:00",
  it: "Lunedì – Giovedì: 15:00 – 00:00\nVenerdì – Sabato: 15:00 – 02:00\nDomenica: 12:00 – 00:00",
};

describe("venue contact", () => {
  it("makes the published phone and address clickable", () => {
    assert.equal(telephoneHref("+40 741 777 711"), "tel:+40741777711");
    assert.equal(
      mapsHref("Strada Covaci nr. 6, București, România."),
      "https://www.google.com/maps/search/?api=1&query=Strada%20Covaci%20nr.%206%2C%20Bucure%C8%99ti%2C%20Rom%C3%A2nia.",
    );
  });

  it("keeps each opening-hours language separate", () => {
    assert.match(hoursForLocale(hours, "ro") ?? "", /Luni – Joi: 15:00 – 00:00/);
    assert.match(hoursForLocale(hours, "en") ?? "", /Sunday: 12:00 – 00:00/);
    assert.match(hoursForLocale(hours, "hu") ?? "", /Vasárnap/);
    assert.match(hoursForLocale(hours, "it") ?? "", /Domenica/);
    assert.equal(hoursForLocale({ ...hours, en: "  " }, "en"), null);
  });

  it("accepts a Facebook page and hides every other address", () => {
    assert.equal(readFacebookUrl(""), null);
    assert.equal(readFacebookUrl("https://facebook.com/csikisor"), "https://facebook.com/csikisor");
    assert.equal(readFacebookUrl("http://facebook.com/csikisor"), null);
    assert.equal(readFacebookUrl("https://example.com/facebook"), null);
  });

  it("rejects a phone that cannot be dialed", () => {
    const plan = planVenueContact({ phone: "berarie", address: "", hours, facebook: "" });
    assert.equal(plan.ok, false);
  });

  it("seeds the venue details without a Facebook page", () => {
    const sql = readFileSync(new URL("../../../prisma/migrations/20261114190000_venue_contact/migration.sql", import.meta.url), "utf8");
    assert.match(sql, /\+40 741 777 711/);
    assert.match(sql, /Strada Covaci nr\. 6, București, România\./);
    assert.match(sql, /Luni – Joi: 15:00 – 00:00/);
    assert.equal(sql.includes("facebook.com"), false);
  });
});
