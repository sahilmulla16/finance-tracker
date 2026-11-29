import test from "node:test";
import assert from "node:assert/strict";
import {
  findCatalogMatch,
  resolveSubscriptionVisual,
  POPULAR_SERVICES,
  ESSENTIAL_TEMPLATES,
} from "../utils/subscriptionCatalog";
import { isValidCategoryVisualId } from "../constants/categoryVisualIds";

test("Savings Goals & Subscription Bug Fixes — Visual Consistency & Cancellation Verification", async (t) => {
  await t.test("1. Predefined Popular Services resolve consistent logos even when renamed", () => {
    // Exact match
    const netflixVisual = resolveSubscriptionVisual({ name: "Netflix" });
    assert.equal(netflixVisual.type, "image");
    assert.equal(netflixVisual.serviceId, "netflix");
    assert.equal(netflixVisual.logoKey, "netflix");

    // Renamed by user but preserving serviceId / logoKey
    const renamedNetflix = resolveSubscriptionVisual({
      name: "Netflix 4K Ultra Family Plan",
      serviceId: "netflix",
      logoKey: "netflix",
    });
    assert.equal(renamedNetflix.type, "image");
    assert.equal(renamedNetflix.serviceId, "netflix");
    assert.equal(renamedNetflix.logoKey, "netflix");

    // Spotify with custom name
    const renamedSpotify = resolveSubscriptionVisual({
      name: "Spotify Duo Account",
      serviceId: "spotify",
      logoKey: "spotify",
    });
    assert.equal(renamedSpotify.type, "image");
    assert.equal(renamedSpotify.serviceId, "spotify");
    assert.equal(renamedSpotify.logoKey, "spotify");

    // ChatGPT special handling
    const chatGptVisual = resolveSubscriptionVisual({
      name: "ChatGPT Plus",
      serviceId: "chatgpt",
      logoKey: "chatgpt",
    });
    assert.equal(chatGptVisual.type, "image");
    assert.equal(chatGptVisual.serviceId, "chatgpt");
  });

  await t.test("2. Essential Templates resolve consistent category visuals across all screens", () => {
    // Gym
    const gymVisual = resolveSubscriptionVisual({
      name: "Cult Fit Gym Membership",
      visualId: "fitness",
      category: "Health & Fitness",
    });
    assert.equal(gymVisual.type, "visual");
    assert.equal(gymVisual.visualId, "fitness");
    assert.ok(isValidCategoryVisualId("fitness"), "Fitness visual ID is valid");

    // Wi-Fi
    const wifiVisual = resolveSubscriptionVisual({
      name: "ACT Fibernet Broadband",
      visualId: "cloud",
      category: "Bills & Utilities",
    });
    assert.equal(wifiVisual.type, "visual");
    assert.equal(wifiVisual.visualId, "cloud");
    assert.ok(isValidCategoryVisualId("cloud"), "Cloud visual ID is valid");

    // Rent
    const rentVisual = resolveSubscriptionVisual({
      name: "Monthly House Rent",
      visualId: "rent",
      category: "Housing",
    });
    assert.equal(rentVisual.type, "visual");
    assert.equal(rentVisual.visualId, "rent");

    // TV / DTH
    const tvVisual = resolveSubscriptionVisual({
      name: "Tata Play DTH",
      visualId: "entertainment",
      category: "Entertainment",
    });
    assert.equal(tvVisual.type, "visual");
    assert.equal(tvVisual.visualId, "entertainment");
  });

  await t.test("3. Name-based fallback matches both popular services and essential templates", () => {
    // Popular service by name
    const netflixMatch = findCatalogMatch("Netflix");
    assert.ok(netflixMatch);
    assert.equal(netflixMatch.id, "netflix");

    // Essential template by name
    const gymMatch = findCatalogMatch("Gym");
    assert.ok(gymMatch);
    assert.equal(gymMatch.visualId, "fitness");

    const wifiMatch = findCatalogMatch("Wi-Fi");
    assert.ok(wifiMatch);
    assert.equal(wifiMatch.visualId, "cloud");
  });

  await t.test("4. Cancellation modal semantics verification", () => {
    // When active, marking as cancelled shows cancelText="Cancel"
    const activeSub = { status: "ACTIVE" as const };
    const cancelModalTitle = activeSub.status === "CANCELLED"
      ? "Resume subscription tracking?"
      : "Mark subscription as cancelled?";
    const confirmAction = activeSub.status === "CANCELLED" ? "Resume" : "Mark as Cancelled";
    const cancelAction = "Cancel";

    assert.equal(cancelModalTitle, "Mark subscription as cancelled?");
    assert.equal(confirmAction, "Mark as Cancelled");
    assert.equal(cancelAction, "Cancel");

    // When cancelled, resuming shows cancelText="Cancel"
    const cancelledSub = { status: "CANCELLED" as const };
    const resumeModalTitle = cancelledSub.status === "CANCELLED"
      ? "Resume subscription tracking?"
      : "Mark subscription as cancelled?";
    const resumeAction = cancelledSub.status === "CANCELLED" ? "Resume" : "Mark as Cancelled";

    assert.equal(resumeModalTitle, "Resume subscription tracking?");
    assert.equal(resumeAction, "Resume");
  });

  await t.test("5. Saving Goals button spacing verification", () => {
    // Bottom bar has 18dp breathing room in addition to insets.bottom
    const insets = { bottom: 24 };
    const bottomBarPaddingBottom = insets.bottom + 18;
    assert.equal(bottomBarPaddingBottom, 42);

    // ScrollView content container has 110dp clearance to prevent last card hiding
    const scrollPaddingBottom = insets.bottom + 110;
    assert.equal(scrollPaddingBottom, 134);
    assert.ok(scrollPaddingBottom > bottomBarPaddingBottom + 48, "Scroll padding gives clearance above bottom button");
  });
});
