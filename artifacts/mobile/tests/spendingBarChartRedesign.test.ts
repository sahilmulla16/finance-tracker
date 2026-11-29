import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  calculateChartTooltipPosition,
  type SpendingChartBucket,
} from "../utils/dailySpend";
import { darkTheme, lightTheme } from "../constants/theme";

describe("Zeno Finance — Spending Bar Chart UI Redesign", () => {
  const chartFile = path.resolve(__dirname, "../components/SpendingChart.tsx");
  const barChartFile = path.resolve(__dirname, "../components/spending/SpendingBarChart.tsx");
  const barFile = path.resolve(__dirname, "../components/spending/SpendingBar.tsx");
  const tooltipFile = path.resolve(__dirname, "../components/spending/SpendingBarTooltip.tsx");
  const axisFile = path.resolve(__dirname, "../components/spending/SpendingChartAxis.tsx");

  test("1. All modular spending chart components exist and are properly structured", () => {
    assert.ok(fs.existsSync(chartFile), "SpendingChart.tsx must exist");
    assert.ok(fs.existsSync(barChartFile), "SpendingBarChart.tsx must exist");
    assert.ok(fs.existsSync(barFile), "SpendingBar.tsx must exist");
    assert.ok(fs.existsSync(tooltipFile), "SpendingBarTooltip.tsx must exist");
    assert.ok(fs.existsSync(axisFile), "SpendingChartAxis.tsx must exist");

    const rootContent = fs.readFileSync(chartFile, "utf-8");
    assert.ok(rootContent.includes("SpendingBarChart"), "Must re-export SpendingBarChart");
    assert.ok(rootContent.includes("SpendingBarTooltip"), "Must re-export SpendingBarTooltip");
    assert.ok(rootContent.includes("SpendingBar"), "Must re-export SpendingBar");
    assert.ok(rootContent.includes("SpendingChartAxis"), "Must re-export SpendingChartAxis");
  });

  test("2. Bar Capsule Geometry — Fully rounded top and bottom ends", () => {
    const barContent = fs.readFileSync(barFile, "utf-8");

    // Fully rounded pill / capsule shape verification
    assert.ok(
      barContent.includes("borderRadius: cornerRadius") ||
      barContent.includes("borderRadius: Math.max(barWidth / 2"),
      "Bar must have corner radius derived from barWidth/2 for full capsule shape"
    );
    assert.ok(
      !barContent.includes("borderBottomLeftRadius: 0"),
      "Bar bottom corners must not be flattened (must remain fully rounded capsule)"
    );
  });

  test("3. Selected State — White circular marker near top of selected capsule", () => {
    const barContent = fs.readFileSync(barFile, "utf-8");

    // Marker styling and presence check
    assert.ok(
      barContent.includes("styles.selectionDot") || barContent.includes("selectionDot:"),
      "Must define circular selection dot for the selected bar"
    );
    assert.ok(
      barContent.includes('backgroundColor: "#FFFFFF"'),
      "Selection marker must be pure white (#FFFFFF) for high contrast"
    );
    assert.ok(
      barContent.includes("dotSize") && barContent.includes("borderRadius: dotSize / 2"),
      "Selection marker must be a clean circle"
    );
  });

  test("4. Floating Tooltip — Dark pill capsule with downward pointer", () => {
    const tooltipContent = fs.readFileSync(tooltipFile, "utf-8");

    assert.ok(
      tooltipContent.includes("styles.tooltipContainer") || tooltipContent.includes("tooltipContainer:"),
      "Tooltip must have capsule container"
    );
    assert.ok(
      tooltipContent.includes("styles.tooltipArrow") || tooltipContent.includes("tooltipArrow:"),
      "Tooltip must render downward caret / arrow"
    );
    assert.ok(
      tooltipContent.includes("borderRadius: radius.full"),
      "Tooltip must use fully rounded capsule border radius"
    );
    assert.ok(
      tooltipContent.includes("fontVariant: [\"tabular-nums\"]"),
      "Tooltip text must use tabular numbers for financial figures"
    );
  });

  test("5. Theme Adaptation — Dark mode uses translucent green, Light mode uses primary navy", () => {
    const barContent = fs.readFileSync(barFile, "utf-8");
    const barChartContent = fs.readFileSync(barChartFile, "utf-8");

    // Dark theme verification
    assert.ok(
      barContent.includes("rgba(61, 220, 151") || barContent.includes("rgba(183, 255, 99"),
      "Dark theme must use translucent green/emerald for inactive bars"
    );
    // Light theme verification
    assert.ok(
      barContent.includes("rgba(16, 28, 61"),
      "Light theme must use translucent primary navy for inactive bars"
    );
    // Never copy the reference's yellow theme
    assert.ok(!barContent.includes("#FFFF00") && !barContent.includes("#FFFF33"), "Must not use yellow theme");
    assert.ok(!barChartContent.includes("#FFFF00") && !barChartContent.includes("#FFFF33"), "Must not use yellow theme");
  });

  test("6. Minimal X-Axis — Labels align with bars and selected day is highlighted", () => {
    const axisContent = fs.readFileSync(axisFile, "utf-8");

    assert.ok(axisContent.includes("isSelected ? colors.primary : colors.fgMuted"), "Selected label must highlight with primary color");
    assert.ok(axisContent.includes("isSelected ? fontWeight.bold : fontWeight.medium"), "Selected label must have bolder typography");
  });

  test("7. Tooltip Clamping & Positioning — First bar, middle bar, and last bar", () => {
    const containerWidth = 336;
    const tooltipWidth = 76;
    const chartBarsHeight = 150;

    // Day 0 (Left edge)
    const leftPos = calculateChartTooltipPosition({
      barIndex: 0,
      totalBars: 7,
      containerWidth,
      tooltipWidth,
      chartBarsHeight,
      barAmount: 1200,
      maxAmount: 5000,
    });
    assert.ok(leftPos.left >= 4, "Left clamped tooltip must not clip left boundary");
    assert.ok(leftPos.arrowLeft >= 6, "Arrow must point toward the left bar");

    // Day 6 (Right edge)
    const rightPos = calculateChartTooltipPosition({
      barIndex: 6,
      totalBars: 7,
      containerWidth,
      tooltipWidth,
      chartBarsHeight,
      barAmount: 2400,
      maxAmount: 5000,
    });
    assert.ok(rightPos.left + tooltipWidth <= containerWidth, "Right clamped tooltip must not overflow container");
    assert.ok(rightPos.arrowLeft > tooltipWidth / 2, "Arrow must point toward the right bar");
  });

  test("8. Accessibility — Buttons, labels, and selected state attributes", () => {
    const barContent = fs.readFileSync(barFile, "utf-8");

    assert.ok(barContent.includes('accessibilityRole="button"'), "Bars must have button accessibility role");
    assert.ok(barContent.includes("accessibilityState={{ selected: isSelected }}"), "Bars must declare accessibility selected state");
    assert.ok(barContent.includes("accessibilityLabel="), "Bars must have descriptive accessibility label");
  });

  test("9. Weekly Bar Width & Clean Capsule Surface — No percentage text inside bars, wider capsule width", () => {
    const barContent = fs.readFileSync(barFile, "utf-8");
    const barChartContent = fs.readFileSync(barChartFile, "utf-8");

    // Percentage bubble must be removed
    assert.ok(!barContent.includes("percentageBubble"), "Bars must not render percentage bubbles");
    assert.ok(!barContent.includes("percentageText"), "Bars must not render percentage text");

    // Bar width must use increased width ratio
    assert.ok(barChartContent.includes("slotWidth * 0.74"), "Weekly bars must use wider slotWidth * 0.74 proportion");
  });
});
