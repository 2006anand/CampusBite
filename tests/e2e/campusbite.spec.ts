import { expect, test } from "@playwright/test";

test.describe("CampusBite End-to-End Production Flow", () => {
  const uniqueEmail = `e2e.student.${Date.now()}@campusbite.edu`;

  test("Public pages load with zero dead links and real database menu", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Your Campus Cravings, Just a Tap Away/i,
      })
    ).toBeVisible();
    await expect(
      page.getByText("Bengal College Of Engineering And Technology, Durgapur")
    ).toBeVisible();
    await expect(page.getByText(/Mid-sem fuel alert/i)).toHaveCount(0);
    await expect(page.getByText(/#CB-2041/i)).toHaveCount(0);

    await page.getByRole("link", { name: "Explore Menu" }).click();
    await expect(page).toHaveURL(/\/menu/);
    await expect(page.getByRole("link", { name: "Back to Home" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Today's Live Menu/i })
    ).toBeVisible();

    // Search & filter
    await page.getByPlaceholder(/Search dosa/i).fill("Dosa");
    await expect(page.getByText("Crispy Ghee Masala Dosa")).toBeVisible();

    // Open Food Details
    await page.getByText("Crispy Ghee Masala Dosa").first().click();
    await expect(page).toHaveURL(/\/menu\/cb-masala-dosa/);
    await expect(
      page.getByRole("heading", { name: "Crispy Ghee Masala Dosa" })
    ).toBeVisible();

    // About page
    await page.goto("/about");
    await expect(
      page.getByRole("heading", { name: /Reimagining Campus Dining/i })
    ).toBeVisible();
  });

  test("Student registers, adds to cart, checks out with Cash, tracks order, and Kitchen/Admin update status", async ({
    page,
  }) => {
    // 1. Register new student
    await page.goto("/register");
    await page.getByLabel("Full Name").fill("E2E Student");
    await page.getByLabel("Campus Email").fill(uniqueEmail);
    await page.getByLabel("Phone Number (Optional)").fill("+91 9988776655");
    await page.getByLabel(/Password/i).fill("StudentPass@123");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(
      page.getByRole("heading", { name: /Hey, E2E/i })
    ).toBeVisible();

    // 2. Student cannot access /admin/dashboard
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/student\/dashboard/);

    // 3. Browse menu, add item to cart, and verify inline - 1 + stepper
    await page.goto("/menu");
    const addBtn = page.getByRole("button", {
      name: /Add Crispy Ghee Masala Dosa to cart/i,
    });
    await addBtn.click();
    await expect(page.getByText("Added to your cart!")).toBeVisible();
    await expect(page.getByTestId("qty-cb-masala-dosa")).toHaveText("1");
    await page
      .getByRole("button", { name: /Increase Crispy Ghee Masala Dosa quantity/i })
      .click();
    await expect(page.getByTestId("qty-cb-masala-dosa")).toHaveText("2");
    await page
      .getByRole("button", { name: /Decrease Crispy Ghee Masala Dosa quantity/i })
      .click();
    await expect(page.getByTestId("qty-cb-masala-dosa")).toHaveText("1");

    // 4. Open Cart Drawer & go to Checkout
    await page.getByRole("button", { name: "Open cart" }).first().click();
    await expect(page.getByRole("heading", { name: "Your Cart" })).toBeVisible();
    await page.getByRole("button", { name: /Proceed to Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout/);

    // Test Custom QR Bill fallback when Razorpay keys are not set: never shows "Your cart is empty" or setup warning
    await page.getByLabel(/Pay Online/i).check();
    await page
      .getByLabel(/Special Kitchen Instructions/i)
      .fill("E2E test extra sambar");
    await page.getByRole("button", { name: /Pay & Confirm/i }).click();
    await expect(
      page.getByRole("heading", { name: /Scan QR & Pay Bill/i })
    ).toBeVisible();
    await expect(page.getByText(/Online Payment Setup Required/i)).toHaveCount(0);
    await expect(page.getByText(/Your cart is empty/i)).toHaveCount(0);
    await expect(page.getByText("Crispy Ghee Masala Dosa")).toBeVisible();
    const qrImg = page.locator('img[src="/images/payment-qr.jpg"]');
    await expect(qrImg).toBeVisible();
    const qrLoaded = await qrImg.evaluate(
      (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
    );
    expect(qrLoaded).toBe(true);

    // 5. Switch saved order to Cash on Pickup and redirect to live order tracker
    await page.getByRole("button", { name: /Switch to Cash on Pickup/i }).click();

    await expect(page).toHaveURL(/\/student\/dashboard\?tab=orders/);
    await expect(page.getByText(/E2E test extra sambar/i)).toBeVisible();

    // Capture the created order number
    const orderNumberLocator = page.locator("span.font-mono.font-extrabold").first();
    const orderNumber = (await orderNumberLocator.textContent())?.trim() ?? "";
    expect(orderNumber).toMatch(/^CB-/);

    // 6. Open printable receipt modal
    await page.getByRole("button", { name: /Receipt/i }).first().click();
    await expect(page.getByText(`Receipt — ${orderNumber}`)).toBeVisible();
    await page.getByRole("button", { name: "Close dialog" }).click();

    // 7. Logout student
    await page.getByRole("button", { name: /Logout/i }).click();
    await expect(page).toHaveURL("/");

    // 8. Login as Kitchen Staff and advance order status
    const kitchenPassword = process.env.SEED_KITCHEN_PASSWORD || "Kitchen@123";
    await page.goto("/login");
    await page.getByLabel("Email Address").fill("kitchen@campusbite.edu");
    await page.getByLabel("Password").fill(kitchenPassword);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/kitchen/);

    const kitchenCard = page.locator("article", { hasText: orderNumber });
    await expect(kitchenCard).toBeVisible();
    await kitchenCard.getByRole("button", { name: /Start Preparing/i }).click();
    await expect(
      page.locator("article", { hasText: orderNumber }).getByRole("button", {
        name: /Mark Ready for Pickup/i,
      })
    ).toBeVisible();

    // Kitchen staff cannot access /admin/dashboard
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/kitchen/);

    // Logout kitchen
    await page.getByRole("button", { name: /Logout/i }).click();

    // 9. Login as Admin via the Admin Login option and verify Dashboard, Analytics, Orders & Menu tabs
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@123";
    await page.goto("/login");
    await page.getByRole("button", { name: /Admin Login/i }).click();
    await expect(page.getByLabel("Email Address")).toHaveValue("admin@campusbite.edu");
    await page.getByLabel("Password").fill(adminPassword);
    await page.getByRole("button", { name: /Sign In as Admin/i }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.getByText("Today's Revenue")).toBeVisible();

    await page.getByRole("button", { name: "Orders", exact: true }).click();
    await expect(
      page.locator("tr", { hasText: orderNumber }).first()
    ).toBeVisible();
    await page
      .getByRole("button", { name: `Delete order ${orderNumber}` })
      .click();
    await page.getByRole("button", { name: "Delete Order", exact: true }).click();
    await expect(page.getByText(`Order ${orderNumber} deleted`)).toBeVisible();

    await page
      .getByRole("button", { name: "Menu Management", exact: true })
      .click();
    await page.getByRole("button", { name: "Next", exact: true }).last().click();
    await page.getByRole("button", { name: "Back", exact: true }).last().click();
    await page.getByPlaceholder("Search menu items...").fill("Crispy Ghee Masala Dosa");
    await expect(
      page.locator("tr", { hasText: "Crispy Ghee Masala Dosa" }).first()
    ).toBeVisible();
    const dosaRow = page.locator("tr", { hasText: "Crispy Ghee Masala Dosa" }).first();
    await dosaRow.getByTitle("Click to edit price").click();
    await page.getByLabel("Edit price for Crispy Ghee Masala Dosa").fill("90");
    await page.getByRole("button", { name: "Save price for Crispy Ghee Masala Dosa" }).click();
    await expect(page.getByText("Crispy Ghee Masala Dosa price updated")).toBeVisible();
    await dosaRow.getByTitle("Click to edit price").click();
    await page.getByLabel("Edit price for Crispy Ghee Masala Dosa").fill("85");
    await page.getByRole("button", { name: "Save price for Crispy Ghee Masala Dosa" }).click();
    await expect(page.getByText("Crispy Ghee Masala Dosa price updated")).toBeVisible();

    await page.getByRole("button", { name: "Analytics", exact: true }).click();
    await expect(page.getByText("Weekly Revenue")).toBeVisible();

    // Verify header Next -> Settings and Back -> Analytics navigation
    await page.getByRole("button", { name: "Next", exact: true }).first().click();
    await expect(
      page.getByRole("button", { name: /Save Canteen Settings/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Update Admin Password/i })
    ).toBeVisible();
    await page.getByRole("button", { name: "Back", exact: true }).first().click();
    await expect(page.getByText("Weekly Revenue")).toBeVisible();

    // Verify zero horizontal overflow across all key Admin tabs on desktop
    for (const tab of ["Orders", "Menu Management", "Students", "Payments"]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      const adminOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(adminOverflow, `Horizontal overflow in Admin tab ${tab}`).toBe(false);
    }
  });

  test("API security: unauthenticated and unauthorized access is blocked", async ({
    request,
  }) => {
    const unauthAdmin = await request.get("/api/admin/analytics");
    expect(unauthAdmin.status()).toBe(401);

    const unauthDeleteOrder = await request.delete("/api/admin/orders/fake-id");
    expect(unauthDeleteOrder.status()).toBe(401);

    const unauthCart = await request.get("/api/cart");
    expect(unauthCart.status()).toBe(401);

    const badWebhook = await request.post("/api/webhooks/razorpay", {
      data: { event: "payment.captured" },
      headers: { "x-razorpay-signature": "invalid" },
    });
    expect(badWebhook.status()).toBe(401);

    const badPaymentWebhook = await request.post("/api/payments/webhook", {
      data: { event: "payment.captured" },
      headers: { "x-razorpay-signature": "invalid" },
    });
    expect(badPaymentWebhook.status()).toBe(401);

    const unauthRefund = await request.post("/api/payments/fake-id/refund", {
      data: { reason: "Unauthorized refund" },
    });
    expect(unauthRefund.status()).toBe(401);

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe("ok");
    expect(healthJson.database).toBe("connected");
  });

  test("Login rejects bad credentials and preserves valid student session across reload", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email Address").fill("aarav@campusbite.edu");
    await page.getByLabel("Password").fill("WrongPassword123");
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page.getByText(/Invalid email or password/i)).toBeVisible();

    // Ensure no hardcoded Quick Fill demo buttons are exposed on /login
    await expect(page.getByText(/Quick Fill Seeded Accounts/i)).toHaveCount(0);

    // Valid seeded student login
    const studentPassword = process.env.SEED_STUDENT_PASSWORD || "Student@123";
    await page.getByLabel("Email Address").fill("aarav@campusbite.edu");
    await page.getByLabel("Password").fill(studentPassword);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    // Reload page to verify HTTP-only session cookie persists cleanly
    await page.reload();
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(
      page.getByRole("heading", { name: /Hey, Aarav/i })
    ).toBeVisible();
  });

  test("Responsive layout, image integrity, and zero console errors across desktop and mobile", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const publicRoutes = ["/", "/menu", "/menu/cb-masala-dosa", "/about", "/login", "/register"];

    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const route of publicRoutes) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Horizontal overflow on ${route} at ${viewport.width}px`).toBe(false);

        const brokenImages = await page.evaluate(() =>
          Array.from(document.querySelectorAll("img"))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.getAttribute("src"))
        );
        expect(brokenImages, `Broken images on ${route}`).toEqual([]);
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
