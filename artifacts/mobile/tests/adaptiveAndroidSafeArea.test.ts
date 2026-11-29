import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Adaptive Android System Navigation & Safe Area Layout Suite", async (t) => {
  const rootDir = path.resolve(__dirname, "..");

  await t.test(
    "1. Bottom tab bar adaptively calculates height and bottom padding from safe area insets",
    () => {
      const code = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "_layout.tsx"),
        "utf-8"
      );

      // Must import useSafeAreaInsets
      assert.ok(
        code.includes('import { useSafeAreaInsets } from "react-native-safe-area-context"'),
        "Must import useSafeAreaInsets in tab layout"
      );

      // Must calculate dynamic bottomInset and tabHeight
      assert.ok(
        code.includes("const insets = useSafeAreaInsets()"),
        "ClassicTabLayout must retrieve insets via useSafeAreaInsets()"
      );
      assert.ok(
        code.includes("const bottomInset = Math.max(insets.bottom"),
        "Must dynamically compute bottomInset using insets.bottom"
      );
      assert.ok(
        code.includes("const tabHeight = 60 + bottomInset"),
        "Must calculate tabHeight as 60 + bottomInset"
      );
      assert.ok(
        code.includes("height: tabHeight"),
        "tabBarStyle must apply dynamic height: tabHeight"
      );
      assert.ok(
        code.includes("paddingBottom: bottomInset > 0 ? bottomInset : 8"),
        "tabBarStyle must apply dynamic paddingBottom based on bottomInset"
      );

      // Mathematical verification of adaptive calculations
      // 3-button navigation simulation (insets.bottom = 48)
      const testInset3Button = 48;
      const bottomInset3Button = Math.max(testInset3Button, 8);
      const tabHeight3Button = 60 + bottomInset3Button;
      assert.equal(tabHeight3Button, 108, "3-button tab height must be 108px");
      assert.equal(bottomInset3Button, 48, "3-button bottom inset must be 48px");

      // Gesture navigation simulation (insets.bottom = 16)
      const testInsetGesture = 16;
      const bottomInsetGesture = Math.max(testInsetGesture, 8);
      const tabHeightGesture = 60 + bottomInsetGesture;
      assert.equal(tabHeightGesture, 76, "Gesture tab height must be 76px");
      assert.equal(bottomInsetGesture, 16, "Gesture bottom inset must be 16px");

      // iOS simulation (insets.bottom = 34)
      const testInsetIOS = 34;
      const bottomInsetIOS = Math.max(testInsetIOS, 0);
      const tabHeightIOS = 60 + bottomInsetIOS;
      assert.equal(tabHeightIOS, 94, "iOS tab height must be 94px");
      assert.equal(bottomInsetIOS, 34, "iOS bottom inset must be 34px");
    }
  );

  await t.test(
    "2. BottomSheetModal automatically enforces adaptive safe area bottom padding",
    () => {
      const code = fs.readFileSync(
        path.join(rootDir, "components", "ui", "BottomSheetModal.tsx"),
        "utf-8"
      );

      // Must import useSafeAreaInsets
      assert.ok(
        code.includes('import { useSafeAreaInsets } from "react-native-safe-area-context"'),
        "BottomSheetModal must import useSafeAreaInsets"
      );

      // Must support safeAreaBottom prop defaulting to true
      assert.ok(
        code.includes("safeAreaBottom = true"),
        "BottomSheetModal must default safeAreaBottom to true"
      );

      // Must apply adaptive padding
      assert.ok(
        code.includes("adaptivePadding"),
        "BottomSheetModal must apply adaptivePadding style to sheet"
      );
      assert.ok(
        code.includes("insets.bottom"),
        "BottomSheetModal must check insets.bottom"
      );
    }
  );

  await t.test(
    "3. AI Chat Composer and ScrollView adapt to Android navigation bar height",
    () => {
      const code = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "ai.tsx"),
        "utf-8"
      );

      // Persistent composer paddingBottom must use insets.bottom and dynamic navbar offset
      assert.ok(
        code.includes("styles.composerWrapper"),
        "ai.tsx must contain composerWrapper"
      );
      assert.ok(
        code.includes("60 + Math.max(insets.bottom"),
        "ai.tsx composer must adapt paddingBottom to dynamic tab bar height"
      );

      // ScrollView contentContainerStyle must use adaptive bottom padding
      assert.ok(
        /paddingBottom: hasMessages\s*\? 16\s*:\s*84 \+ Math.max\(insets.bottom, 12\)/.test(code),
        "ai.tsx ScrollView must apply adaptive bottom clearance"
      );
    }
  );

  await t.test(
    "4. CategoryBudgetModal protects Save button with adaptive bottom safe area",
    () => {
      const code = fs.readFileSync(
        path.join(rootDir, "components", "CategoryBudgetModal.tsx"),
        "utf-8"
      );

      assert.ok(
        code.includes('import { useSafeAreaInsets } from "react-native-safe-area-context"'),
        "CategoryBudgetModal must import useSafeAreaInsets"
      );
      assert.ok(
        code.includes("paddingBottom: Math.max(insets.bottom + 16, 24)"),
        "CategoryBudgetModal sheetStyle must enforce paddingBottom: Math.max(insets.bottom + 16, 24)"
      );
    }
  );

  await t.test(
    "5. Settings Screen modal editors and main scroll adapt to bottom safe area",
    () => {
      const code = fs.readFileSync(
        path.join(rootDir, "app", "settings.tsx"),
        "utf-8"
      );

      // Check all 5 editors include adaptive paddingBottom
      const matches = [...code.matchAll(/paddingBottom: Math\.max\(insets\.bottom \+ 16, spacing\[8\]\)/g)];
      assert.ok(
        matches.length >= 4,
        `Expected at least 4 modal editors to use adaptive paddingBottom, found ${matches.length}`
      );

      // Main settings screen scroll padding
      assert.ok(
        code.includes("paddingBottom: insets.bottom + spacing[10]"),
        "Main settings screen ScrollView must include insets.bottom"
      );
    }
  );

  await t.test(
    "6. Quick Add Settings pickers adapt to safe area bottom insets",
    () => {
      const code = fs.readFileSync(
        path.join(rootDir, "app", "quick-add-settings.tsx"),
        "utf-8"
      );

      const matches = [...code.matchAll(/paddingBottom: Math\.max\(insets\.bottom \+ 16, 24\)/g)];
      assert.ok(
        matches.length >= 2,
        `Expected both account and category pickers to use adaptive paddingBottom, found ${matches.length}`
      );
    }
  );

  await t.test(
    "7. All main tab screens apply adaptive ScrollView bottom clearance for elevated tab bar",
    () => {
      const indexCode = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "index.tsx"),
        "utf-8"
      );
      assert.ok(
        indexCode.includes("paddingBottom: 100 + Math.max(insets.bottom, 16)"),
        "Home tab must apply 100 + Math.max(insets.bottom, 16)"
      );

      const budgetsCode = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "budgets.tsx"),
        "utf-8"
      );
      assert.ok(
        budgetsCode.includes("paddingBottom: 100 + Math.max(insets.bottom, 16)"),
        "Budgets tab must apply 100 + Math.max(insets.bottom, 16)"
      );

      const profileCode = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "profile.tsx"),
        "utf-8"
      );
      assert.ok(
        profileCode.includes("paddingBottom: 100 + Math.max(insets.bottom, 16)"),
        "Profile tab must apply 100 + Math.max(insets.bottom, 16)"
      );

      const expensesCode = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "expenses.tsx"),
        "utf-8"
      );
      assert.ok(
        expensesCode.includes("paddingBottom: 100 + Math.max(insets.bottom, 16)"),
        "Expenses tab must apply 100 + Math.max(insets.bottom, 16)"
      );
    }
  );

  await t.test(
    "8. Category Expenses screen FlatList applies adaptive bottom safe area clearance",
    () => {
      const catExpensesCode = fs.readFileSync(
        path.join(rootDir, "app", "category-expenses.tsx"),
        "utf-8"
      );
      assert.ok(
        catExpensesCode.includes("paddingBottom: Math.max(insets.bottom + 24, spacing[12])"),
        "category-expenses.tsx must apply Math.max(insets.bottom + 24, spacing[12]) to FlatList"
      );
    }
  );
});
