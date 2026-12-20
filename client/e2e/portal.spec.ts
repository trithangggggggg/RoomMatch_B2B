import { expect, test, type Page } from '@playwright/test';

const account = { id: 42, role: 'TENANT', fullName: 'Tài khoản thử', email: 'demo@example.com', ekycStatus: 'VERIFIED' };

async function session(page: Page, role = 'TENANT') {
  const user = { ...account, role };
  await page.addInitScript(data => {
    if (sessionStorage.getItem('initialized')) return;
    sessionStorage.setItem('initialized', '1');
    localStorage.setItem('accessToken', 'test-session');
    localStorage.setItem('user', JSON.stringify(data));
    localStorage.setItem('roommatch_onboarding_v2_' + data.role + '_' + data.id, 'done');
  }, user);
  await page.route('**/api/users/profile', route => route.fulfill({ json: user }));
}

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:5196' || url.pathname.startsWith('/ws')) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const room = { id: 8, price: 3000000, address: 'Hà Nội', area: 25, images: [], roomName: 'Phòng thử' };
    if (url.pathname.endsWith('/reputation')) return route.fulfill({ json: { score: 80, history: [] } });
    if (url.pathname === '/api/rooms/8') return route.fulfill({ json: {
      ...room, status: 'DISPLAYING', landlordName: 'Chủ trọ', landlordId: 7, amenities: [], description: 'Test',
    } });
    if (url.pathname.includes('/reviews/room/')) return route.fulfill({ json: [] });
    const content = Array.from({ length: 6 }, (_, i) => ({
      ...room, room, tenant: account, id: i + 1, createdAt: '2026-12-01', month: 12, year: 2026,
      totalAmount: 3000000, monthlyRent: 3000000, startDate: '2026-12-01', endDate: '2027-12-01',
      status: url.pathname.includes('contracts') ? 'PENDING_CONFIRM' : url.pathname.includes('invoices') ? 'UNPAID' : 'PENDING',
      preferredViewingTime: '2026-12-30T12:00:00',
    }));
    const json = /notifications|favorites|amenities|chat/.test(url.pathname) ? [] :
      { content, totalPages: 1, totalElements: content.length, firstInvoices: [] };
    return route.fulfill({ json });
  });
});

for (const [role, width, first] of [
  ['TENANT', 320, 'Người thuê'], ['LANDLORD', 768, 'Chủ trọ'], ['ADMIN', 1366, 'Quản trị viên'],
] as const) {
  test(role + ' can search FAQ and read policy from profile', async ({ page }) => {
    await session(page, role);
    await page.setViewportSize({ width, height: 720 });
    await page.route('**/api/public/homepage-config', route => route.fulfill({ json: {
      faqs: { enabled: true, items: [{ question: 'Cẩm nang thử nghiệm', answer: 'Nội dung công khai' }] },
      contact: { email: 'support@example.com' },
    } }));
    const path = '/' + role.toLowerCase() + '/profile';
    await page.goto(path);
    await page.getByRole('link', { name: 'Câu hỏi thường gặp' }).click();
    await expect(page.locator('.hc-faq summary small').first()).toHaveText(first);
    if (role !== 'ADMIN') {
      await expect(page.locator('.chat-float-btn')).toBeHidden();
      await page.locator('.hc-chat').click();
      await expect(page.locator('.chat-window')).toBeVisible();
      await page.reload();
    }
    const search = page.getByRole('textbox', { name: 'Tìm câu hỏi' });
    await search.fill('cam nang thu nghiem');
    await page.locator('.hc-faq summary').click();
    await expect(page.getByText('Nội dung công khai')).toBeVisible();
    await search.fill('zzz-test-none');
    await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await page.getByLabel('Chủ đề', { exact: true }).selectOption('bao-mat');
    await search.fill('doi email');
    await page.locator('.hc-faq summary').first().click();
    await page.getByText('Xem chính sách liên quan').first().click();
    await expect(page).toHaveURL(/help=policy&chapter=bao-mat/);
    await page.reload();
    await expect(page.locator('.hc-paper h2')).toContainText('OTP');
    await page.getByText('Chương sau').click();
    await expect(page.locator('.hc-paper h2')).toContainText('danh tính');
    await page.getByText('Mục lục chính sách', { exact: true }).click();
    await page.getByLabel('Tìm trong chính sách').fill('khau tru');
    await expect(page.locator('.hc-toc a').first()).toBeVisible();
    await page.getByText('Đọc toàn bộ').click();
    await expect(page.locator('.hc-paper')).toHaveCount(15);
    await page.locator('.hc-pager a').click();
    await expect(page.locator('.hc-toc a')).toHaveCount(15);
    await expect(page.locator('.hc-contact a[href="mailto:support@example.com"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.locator('.hc-back').click();
    await expect(page).toHaveURL('http://127.0.0.1:5196' + path);
    await page.getByRole('link', { name: 'Chính sách sàn', exact: true }).click();
    await expect(page.locator('.hc-toc')).toBeVisible();
  });
}

for (const failure of ['offline', '429', '503', 'refresh-503']) {
  test('preserves session and retries after ' + failure, async ({ page }) => {
    await session(page);
    let failed = true;
    await page.route('**/api/users/profile', route => {
      if (!failed) return route.fallback();
      if (failure === 'offline') return route.abort('internetdisconnected');
      return route.fulfill({ status: failure === 'refresh-503' ? 401 : Number(failure), json: {} });
    });
    await page.route('**/api/auth/refresh', route => route.fulfill({ status: 503, json: {} }));
    await page.goto('/tenant/dashboard');
    const retry = page.getByRole('button', { name: 'Thử lại' });
    await expect(retry).toBeVisible();
    await expect(page.locator('.portal-main')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBe('test-session');
    failed = false;
    await retry.click();
    await expect(page.locator('.portal-main')).toBeVisible();
  });
}

test('expired refresh token returns to login', async ({ page }) => {
  await session(page);
  await page.route('**/api/users/profile', route => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/auth/refresh', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/tenant/dashboard');
  await expect(page).toHaveURL(/login\?expired=true/);
  await expect(page.locator('#password')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
});

test('password login saves only the access token', async ({ page }) => {
  await page.route('**/api/auth/login', route => route.fulfill({ json: { ...account, token: 'session-ok' } }));
  await page.goto('/login');
  await page.locator('#email').fill(account.email);
  await page.locator('#password').fill('example-password');
  await page.locator('form button[type=submit]').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('accessToken'))).toBe('session-ok');
  expect(await page.evaluate(() => localStorage.getItem('refreshToken'))).toBeNull();
});

for (const role of ['TENANT', 'LANDLORD', 'ADMIN']) {
  test(role + ' small screens and desktop navigation', async ({ page }) => {
    await session(page, role);
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto('/' + role.toLowerCase() + '/dashboard');
    const nav = page.locator('.portal-bottom-nav');
    await expect(nav).toBeVisible();
    await expect(page.locator('.portal-main h1, .portal-main h2, .portal-main h3').first()).toBeVisible();
    await page.mouse.move(150, 350);
    await page.mouse.wheel(0, 750);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight ||
      scrollY > 0 || (document.querySelector('.portal-main')?.scrollTop ?? 0) > 0)).toBe(true);
    await page.locator('button.portal-bottom-tab').click();
    await expect(page.locator('.portal-mobile-drawer')).toBeVisible();
    await page.locator('.portal-drawer-head button').click();
    await expect(page.locator('.portal-mobile-drawer')).toHaveCount(0);
    for (const width of [360, 390, 768, 1366, 1920]) {
      await page.setViewportSize({ width, height: 740 });
      await expect(page.locator('.portal-main')).toBeVisible();
      await expect(nav).toBeVisible({ visible: width <= 768 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}

test('map loads all pages and only rotates visible photos', async ({ page }) => {
  const pages: number[] = [];
  await page.route('**/api/rooms?*', route => {
    const params = new URL(route.request().url()).searchParams;
    const number = Number(params.get('page'));
    const size = Number(params.get('size'));
    pages.push(number);
    const content = Array.from({ length: Math.min(size, 111 - number * size) }, (_, index) => ({
      id: number * size + index, roomName: 'Phòng thử', area: 24, address: 'Hà Nội', price: 2300000,
      latitude: 21.01 + index / 1000, longitude: 105.8 + number / 100,
      images: [{ imageUrl: '/home/sunlit-room.jpg', isCover: true }, { imageUrl: '/home/chair.jpg' }],
    }));
    return route.fulfill({ json: { number, content, totalElements: 111, last: (number + 1) * size >= 111 } });
  });
  await page.goto('/rooms');
  await expect(page.locator('.listing-cell')).toHaveCount(9);
  await page.getByRole('button', { name: 'Bản đồ', exact: true }).click();
  await expect(page.locator('.listing-cell')).toHaveCount(111);
  await expect(page.locator('.search-page')).not.toContainText('111 phòng');
  const pins = page.locator('.rm-price-marker, .rm-cluster');
  await expect.poll(() => pins.evaluateAll(items => items.reduce((n, el) =>
    n + (el.classList.contains('rm-cluster') ? Number(el.textContent) : 1), 0))).toBe(111);
  const count = await pins.count();
  await page.locator('.rm-cluster').first().evaluate(el => (el as HTMLElement).click());
  await expect.poll(() => pins.count()).toBeGreaterThan(count);
  expect(pages).toContain(1);
  await expect(page.locator('.listing-cell').last().locator('img')).toHaveCount(1);
});

const activeContact = { contractId: 51, roomId: 8, roomName: 'Studio 302', monthlyRent: 3800000, partnerId: 7, partnerName: 'Minh Anh' };

async function mockRentalChat(page: Page) {
  const conversation = { ...activeContact, id: 15 };
  await page.route('**/api/v1/contracts/active-contacts', r => r.fulfill({ json: [activeContact] }));
  await page.route('**/api/chat/conversations/start', r => r.fulfill({ json: conversation }));
  await page.route('**/api/chat/conversations?*', r => r.fulfill({ json: [conversation] }));
}

test('rental contacts open the active room and use a private nickname', async ({ page }) => {
  await session(page, 'LANDLORD');
  await mockRentalChat(page);
  let nickname = '';
  await page.route('**/api/v1/contracts/active-contacts', r => r.fulfill({ json: [{ ...activeContact, nickname }] }));
  await page.route('**/api/v1/contracts/active-contacts/7/nickname', r => {
    nickname = r.request().postDataJSON().nickname;
    return r.fulfill({ json: {} });
  });
  await page.goto('/landlord/dashboard');
  await page.getByRole('button', { name: 'Đặt tên gợi nhớ cho Minh Anh' }).click();
  await page.locator('input[name="nickname"]').fill('Anh phòng 302');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('.rental-nickname')).toHaveText('Anh phòng 302');
  await page.locator('.rental-contact .btn').click();
  await expect(page.locator('.chat-window .partner-name')).toHaveText('Anh phòng 302');
});

test('rental contacts open the correct tenant chat on mobile', async ({ page }) => {
  await session(page);
  await mockRentalChat(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tenant/dashboard');
  const started = page.waitForRequest('**/api/chat/conversations/start');
  await page.getByRole('button', { name: 'Chat với chủ trọ' }).click();
  expect((await started).postDataJSON()).toMatchObject({ receiverId: 7, roomId: 8 });
  await expect(page.getByRole('button', { name: 'Đóng tin nhắn' })).toBeVisible();
});

test('invoice chat sends once on double click and reopens without resending', async ({ page }) => {
  await session(page, 'LANDLORD');
  await mockRentalChat(page);
  let sent = 0;
  const invoice = { ...activeContact, id: 55, month: 12, year: 2026, version: 0, tenantId: 7,
    tenantName: 'Minh Anh', totalAmount: 3800000, status: 'UNPAID', dueDate: '2026-12-31', roomFee: 3800000 };
  await page.route('**/api/v1/invoices/landlord?*', r => r.fulfill({ json: { content: [invoice], totalPages: 1, totalElements: 1 } }));
  await page.route('**/api/chat/send-invoice', r => { sent++; return r.fulfill({ json: { id: 91 } }); });
  await page.goto('/landlord/invoices');
  await page.getByRole('button', { name: 'Gửi hóa đơn', exact: true }).evaluate((el: HTMLButtonElement) => { el.click(); el.click(); });
  const open = page.getByRole('button', { name: 'Mở chat', exact: true });
  await expect(open).toBeEnabled();
  await page.getByRole('button', { name: 'Đóng tin nhắn' }).click();
  await open.click();
  await expect(open).toBeEnabled();
  expect(sent).toBe(1);
});

test('chat distinguishes rooms from the same landlord and keeps drafts separate', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  const threads = ['Studio Cầu Giấy', 'Phòng đôi Hà Đông'].map((roomName, i) => ({
    id: i + 1, roomId: 8 + i, roomName, partnerId: 7, partnerName: 'Chủ trọ An', unreadCount: 0,
  }));
  await page.route('**/api/chat/**', route => {
    const path = new URL(route.request().url()).pathname;
    const id = Number(path.split('/')[4]);
    if (path.endsWith('/messages')) return route.fulfill({ json: [
      { id, conversationId: id, senderId: 7, type: 'TEXT', content: 'Tin nhắn ' + id },
    ] });
    return route.fulfill({ json: path.endsWith('/conversations') ? threads : {} });
  });
  await page.goto('/rooms/8');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Mở tin nhắn');
  const chat = page.locator('.chat-window');
  await expect(chat.locator('.chat-open-thread')).toHaveCount(2);
  await expect(chat).not.toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await chat.getByRole('searchbox').fill('Cầu Giấy');
  await chat.locator('.chat-open-thread').click();
  await expect(chat).toContainText('Tin nhắn 1');
  await chat.getByRole('textbox').fill('Nháp phòng 8');
  await click('Quay lại danh sách tin nhắn');
  await chat.getByRole('searchbox').fill('Hà Đông');
  await chat.locator('.chat-open-thread').click();
  await expect(chat).toContainText('Tin nhắn 2');
  await expect(chat.getByRole('textbox')).toHaveValue('');
  await expect(chat.locator('.chat-room')).toHaveAttribute('href', '/rooms/9');
  await click('Quay lại danh sách tin nhắn');
  await chat.getByRole('searchbox').clear();
  await chat.locator('.chat-open-thread').first().click();
  await expect(chat.getByRole('textbox')).toHaveValue('Nháp phòng 8');
});

test('room filters keep the draft across collapse, map view and mobile', async ({ page }) => {
  await page.route('**/api/rooms?*', route => route.fulfill({ json: { content: [], number: 0, last: true } }));
  await page.goto('/rooms');
  const search = page.locator('#filter-search');
  const pane = page.locator('.results-pane');
  const width = await pane.evaluate(el => el.clientWidth);
  await expect(pane.locator('.sticky-toolbar h1')).toHaveCount(0);
  await search.fill('Cầu Giấy');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Thu gọn bộ lọc');
  await expect(search).toBeHidden();
  await expect(page.locator('#room-filters h2')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Mở bộ lọc' })).toBeInViewport();
  await expect.poll(() => pane.evaluate(el => el.clientWidth)).toBeGreaterThan(width);
  await click('Bản đồ');
  await click('Mở bộ lọc');
  await expect(search).toHaveValue('Cầu Giấy');
  await click('Thu gọn bộ lọc');
  await page.setViewportSize({ width: 390, height: 844 });
  await click('Bộ lọc tìm phòng');
  await expect(search).toHaveValue('Cầu Giấy');
  await click('Thu gọn');
  await expect(search).toBeHidden();
});

for (const role of ['TENANT', 'LANDLORD']) {
  test(role + ' opens current occupants before adding or removing a roommate', async ({ page }) => {
    await session(page, role);
    await page.setViewportSize({ width: role === 'TENANT' ? 360 : 1280, height: 740 });
    const contract = { id: 91, roomName: 'Studio 1', tenantName: 'Lê Hoài An', tenantPhone: '0900000001',
      monthlyRent: 3000000, depositAmount: 3000000, status: 'ACTIVE', startDate: '2026-01-01', endDate: '2028-12-31' };
    await page.route('**/api/v1/contracts/' + role.toLowerCase() + '?*', route =>
      route.fulfill({ json: { content: [contract], totalElements: 1, totalPages: 1 } }));
    let people: object[] = [];
    await page.route('**/api/v1/roommates/**', route => {
      const req = route.request();
      if (req.method() === 'POST') people = [{ ...req.postDataJSON(), id: 13 }];
      if (req.method() === 'DELETE') people = [];
      return route.fulfill({ json: people });
    });
    await page.goto('/' + role.toLowerCase() + '/contracts');
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
    await click('Nhân khẩu');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Nhân khẩu hiện tại (1)');
    await expect(dialog).toContainText('Lê Hoài An');
    await expect(dialog.locator('input')).toHaveCount(0);
    await click('Thêm nhân khẩu');
    await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
    await click('Thêm nhân khẩu');
    await dialog.getByLabel('Họ và tên').fill('Nguyễn An');
    await dialog.getByLabel('Ngày sinh').fill('2001-09-08');
    await dialog.getByLabel('Số điện thoại').fill('0900000002');
    await dialog.getByLabel('CMND/CCCD').fill('000000000123');
    await click('Lưu thông tin');
    await expect(dialog).toContainText('Nhân khẩu hiện tại (2)');
    await click('Xóa Nguyễn An');
    await click('Xóa');
    await expect(dialog).toContainText('Nhân khẩu hiện tại (1)');
  });
}

test('mobile glass follows navigation and respects reduced motion', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 740 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/tenant/dashboard');
  const nav = page.locator('.portal-bottom-nav');
  const lens = () => nav.evaluate(el => {
    const style = getComputedStyle(el, '::before');
    return [style.translate, style.transitionDuration];
  });
  await expect(nav).toBeVisible();
  const [start, duration] = await lens();
  expect(duration).not.toBe('0s');
  await nav.locator('a').nth(2).click();
  await expect(nav.locator('.active')).toHaveAttribute('href', '/tenant/requests');
  await expect.poll(async () => (await lens())[0]).not.toBe(start);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await lens())[1]).toBe('0s');
  await page.goBack();
  await expect.poll(async () => (await lens())[0]).toBe(start);
});

test('tenant dashboard scrolls after closing the drawer', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/tenant/dashboard');
  await page.locator('button.portal-bottom-tab').click();
  await page.locator('.portal-drawer-head button').click();
  await expect(page.locator('.table-container')).toBeVisible();
  await page.mouse.move(160, 410);
  await page.mouse.wheel(0, 1800);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

test('challenged login requires the email challenge before saving tokens', async ({ page }) => {
  await page.route('**/api/auth/login', route => {
    const body = route.request().postDataJSON();
    return body.otpCode === '123456'
      ? route.fulfill({ json: { ...account, token: 'verified' } })
      : route.fulfill({ status: 202, json: { otpRequired: true, message: 'Mã xác minh' } });
  });
  await page.goto('/login');
  await page.locator('#email').fill(account.email);
  await page.locator('#password').fill('example-password');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('.otp-digits input')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
  await page.locator('.otp-digits input').fill('123456');
  await page.locator('.trozi-dialog button[type=submit]').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('accessToken'))).toBe('verified');
});

for (const [path, action, confirm, endpoint] of [
  ['tenant/requests', 'Hủy', 'Xác nhận hủy', '/rental-requests/1/cancel'],
  ['landlord/requests', 'Duyệt', '', '/rental-requests/1/status?status=ACCEPTED'],
  ['tenant/contracts', 'Ký xác nhận', 'Đồng ý ký hợp đồng', '/v1/contracts/tenant/1/confirm'],
  ['tenant/invoices', 'Tôi đã chuyển khoản', 'Đã chuyển khoản', '/v1/invoices/1/tenant-confirm'],
]) {
  test('mobile action ' + path, async ({ page }) => {
    await session(page, path.split('/')[0].toUpperCase());
    await page.setViewportSize({ width: 390, height: 844 });
    const writes: string[] = [];
    await page.route('**/api/**', route => {
      if (route.request().method() !== 'PUT') return route.fallback();
      const url = new URL(route.request().url());
      writes.push(url.pathname + url.search);
      return route.fulfill({ json: {} });
    });
    await page.goto('/' + path);
    const button = page.getByRole('button', { name: action, exact: true }).first();
    await expect(button).toBeVisible();
    await button.click();
    if (confirm) {
      expect(writes).toEqual([]);
      await page.getByRole('button', { name: confirm, exact: true }).click();
    }
    await expect.poll(() => writes).toEqual(['/api' + endpoint]);
  });
}

test('room contact card stays clear of footer services across the tablet breakpoint', async ({ page }) => {
  await page.goto('/rooms/8');
  const contact = page.locator('.detail-sidebar .sidebar-card').last();
  await expect(contact).toBeVisible();
  for (const width of [320, 390, 768, 964, 1024, 1025, 1366]) {
    await page.setViewportSize({ width, height: 910 });
    await page.locator('.footer-services').scrollIntoViewIfNeeded();
    const card = await contact.boundingBox();
    const footer = await page.locator('.footer-services').boundingBox();
    expect(card!.y + card!.height, 'Contact card at ' + width + 'px').toBeLessThanOrEqual(footer!.y);
    await expect(page.locator('.detail-sidebar')).toHaveCSS('top', width <= 1024 ? '0px' : '80px');
  }
});

test('tenant submits one viewing request for a displayed room', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const writes: unknown[] = [];
  await page.route('**/api/rental-requests/8', route => {
    if (route.request().method() === 'POST') writes.push(route.request().postDataJSON());
    return route.fulfill({ json: {} });
  });
  await page.goto('/rooms/8');
  await expect(page.getByRole('banner').getByText('Chi tiết phòng')).toBeVisible();
  await page.getByRole('button', { name: 'Hẹn xem phòng' }).click();
  await page.locator('#viewing-time').fill('2030-08-19T10:00');
  await page.locator('#booking-msg').fill('Xem phòng buổi sáng');
  await page.getByRole('button', { name: 'Gửi yêu cầu', exact: true }).click();
  await expect.poll(() => writes).toEqual([{ message: 'Xem phòng buổi sáng', preferredViewingTime: '2030-08-19T10:00' }]);
});

test('registration uses field validation and a separate verification step', async ({ page }) => {
  await page.goto('/register/tenant');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('#tenant-fullName')).toBeFocused();
  for (const [id, value] of Object.entries({
    fullName: 'Khách thử', email: 'registration@example.com', phone: '0900000001',
    password: 'Example1234', confirm: 'Example1234',
  })) await page.locator('#tenant-' + id).fill(value);
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('#tenant-otp')).toBeVisible();
  await page.locator('#tenant-otp').fill('123456');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/\/login$/);
});

test('a renewed session survives profile retry', async ({ page }) => {
  await session(page);
  await page.route('**/api/users/profile', route =>
    route.request().headers().authorization === 'Bearer renewed'
      ? route.fallback()
      : route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/auth/refresh', route => route.fulfill({ json: { accessToken: 'renewed' } }));
  await page.goto('/tenant/dashboard');
  await expect(page.locator('.portal-main')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBe('renewed');
});

test('admin review search only applies after submit', async ({ page }) => {
  await session(page, 'ADMIN');
  const searches: string[] = [];
  await page.route('**/api/admin/reviews?*', route => {
    const params = new URL(route.request().url()).searchParams;
    const search = params.get('search');
    if (search) searches.push(search);
    return route.fulfill({ json: { content: [], totalPages: 1 } });
  });
  await page.goto('/admin/reviews');
  const field = page.getByPlaceholder('Tìm kiếm nội dung, người đánh giá...');
  await field.fill('Phòng sạch');
  expect(searches).toEqual([]);
  await field.press('Enter');
  await expect.poll(() => searches).toEqual(['Phòng sạch']);
  await expect(field).toHaveValue('Phòng sạch');
});

test.describe('touch navigation', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 740 } });

  test('swipes reach the end of the tenant dashboard', async ({ page, context }) => {
    await session(page);
    await page.goto('/tenant/dashboard');
    await expect(page.locator('.table-container')).toBeVisible();
    const cdp = await context.newCDPSession(page);
    for (let i = 0; i < 3; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 600 }] });
      for (let y = 555; y >= 105; y -= 45) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180, y }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await expect.poll(() => page.evaluate(() =>
      scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2)).toBe(true);
  });
});

test('report dialog fits the viewport and preserves edits on failure', async ({ page }) => {
  await session(page);
  await page.goto('/rooms/8');
  const trigger = page.getByRole('button', { name: 'Báo cáo vi phạm' });
  const dialog = page.locator('.trozi-dialog [role=dialog]');
  for (const [width, height] of [[320,568],[360,640],[390,844],[768,800],[1366,768],[1920,1080]]) {
    await page.setViewportSize({width, height});
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate(el => el.offsetWidth)).toBe(Math.min(width - 24, 480));
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.offsetHeight <= innerHeight)).toBeTruthy();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
  await page.route('**/api/reports/room/8', route => route.abort());
  await trigger.click();
  await dialog.getByRole('combobox').selectOption('Khác');
  await dialog.getByRole('textbox').fill('Thông tin sai');
  await dialog.getByText('Gửi báo cáo').click();
  await expect(dialog.getByRole('alert')).toContainText('Chưa gửi');
  await page.keyboard.press('Escape');
  await dialog.getByText('Nhập tiếp').click();
  await expect(dialog.getByRole('textbox')).toHaveValue('Thông tin sai');
});

test('room editor validates fields and retries uploads on the same draft', async ({ page }) => {
  await session(page, 'LANDLORD');
  let drafts = 0, uploads = 0;
  const publications: string[] = [];
  await page.route('**/api/rooms/18/status?*', route => {
    publications.push(route.request().url());
    return route.fulfill({ json: {} });
  });
  await page.route('**/api/rooms', route => {
    drafts++;
    return route.fulfill({ json: { id: 18 } });
  });
  await page.route('**/api/rooms/18/images', route => ++uploads === 2
    ? route.fulfill({ status: 400, json: { message: 'Lỗi tệp' } }) : route.fulfill({ json: {} }));
  await page.goto('/landlord/rooms/new');
  const submit = page.getByRole('button', { name: 'Lưu nháp', exact: true });
  await page.locator('#area').fill('0');
  await page.locator('#maxCapacity').fill('2.5');
  await submit.click();
  await expect(page.locator('#roomName')).toBeFocused();
  await expect(page.locator('#area-error')).toBeVisible();
  await expect(page.locator('#maxCapacity-error')).toBeVisible();
  expect(drafts).toBe(0);
  for (const [id, value] of Object.entries({ roomName:'Phòng A', address:'Hà Nội', area:'20.5', price:'2000000', maxCapacity:'2' }))
    await page.locator('#' + id).fill(value);
  await page.locator('.room-media-picker input').setInputFiles(['a.png','b.png'].map(name =>
    ({ name, mimeType:'image/png', buffer: Buffer.from('image') })));
  await submit.click();
  await expect(page.getByText(/Đã lưu phòng #18/)).toContainText('b.png');
  await page.getByRole('button', { name: 'Thử lại tệp chưa tải' }).click();
  await expect(page).toHaveURL(/landlord\/rooms$/);
  expect(drafts).toBe(1);
  expect(uploads).toBe(3);
  expect(publications).toHaveLength(0);
});

test('password reset preserves leading zero and keeps timer on rejected codes', async ({ page }) => {
  await page.route('**/api/auth/verify-otp', route => {
    expect(route.request().postDataJSON().otpCode).toBe('012345');
    return route.fulfill({ status: 400, json: { message: 'Mã chưa đúng' } });
  });
  await page.goto('/forgot-password');
  await page.locator('#email').fill('hello@example.com');
  await page.getByText('Gửi mã xác minh', { exact: true }).click();
  await page.locator('.otp-digits input').fill('012 345');
  await page.locator('#password').fill('new-password');
  await page.locator('#confirm').fill('new-password');
  await expect(page.getByText(/Gửi lại mã/)).toBeDisabled();
  await page.getByRole('button', { name: 'Đổi mật khẩu', exact:true }).click();
  await expect(page.locator('.otp-form [role=alert]')).toContainText('Mã chưa đúng');
  await expect(page.locator('.otp-digits input')).toHaveValue('012345');
});

test('private viewing feedback requires confirmation and does not promise a refund', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.route('**/api/rental-requests/my-requests*', route => route.fulfill({ json: { content: [{
    id: 17, room: { id: 8, roomName: 'Phòng thử', address: 'HN', price: 3000000 },
    createdAt: '2026-12-01', status: 'DEPOSIT_CONFIRMED',
  }], totalPages: 1 } }));
  await page.goto('/tenant/requests');
  await page.getByText('Phản hồi sau xem', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText(/Phòng không đúng mô tả/).click();
  await expect(dialog.getByText(/chưa được hoàn/)).toBeVisible();
  const submit = dialog.getByText('Gửi phản hồi');
  await expect(submit).toBeDisabled();
  await dialog.getByRole('checkbox').check();
  const sent = page.waitForRequest(req => req.url().endsWith('/17/post-viewing-feedback'));
  await submit.click();
  expect((await sent).postData()).toContain('MISMATCH_OR_UNAVAILABLE');
  await expect(dialog).toBeHidden();
});

test('admin previews and publishes help content on mobile, keeping chapter links', async ({ page }) => {
  await session(page, 'ADMIN');
  await page.setViewportSize({ width: 390, height: 844 });
  let current: { version: number | null; questions?: string[][] } = { version: null };
  await page.route('**/api/help-center', r => r.fulfill({ json: current }));
  await page.route('**/api/admin/help-center', r => {
    const payload = r.request().postDataJSON();
    expect(payload.version).toBe(current.version);
    current = { ...payload, version: (current.version ?? -1) + 1 };
    return r.fulfill({ json: current });
  });
  await page.goto('/admin/profile');
  await page.getByRole('link', { name: 'Quản lý nội dung' }).click();
  const dialog = page.getByRole('dialog');
  const submit = async (name: string) => dialog.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Thêm câu hỏi' }).click();
  await dialog.getByLabel('Chủ đề').selectOption('lich-hen');
  await dialog.getByLabel('Câu hỏi', { exact: true }).fill('Xem lịch thử ở đâu?');
  await dialog.getByLabel('Câu trả lời').fill('Mở lịch của tôi.');
  await submit('Xem trước');
  expect(current.version).toBeNull();
  await submit('Xuất bản');
  await expect(dialog).toHaveCount(0);
  expect(current.questions?.at(-1)?.[0]).toBe('lich-hen');
  await page.getByRole('link', { name: /Chính sách/ }).click();
  await page.getByLabel('Tìm nội dung').fill('Xem miễn phí');
  await page.locator('.hm-item').filter({ hasText: 'Xem miễn phí' }).first().click();
  await dialog.getByLabel('Tên chương').fill('Lịch xem thử');
  await submit('Xem trước');
  await submit('Xuất bản');
  await expect(dialog).toHaveCount(0);
  await page.goto('/admin/profile?help=faq');
  await page.getByLabel('Tìm câu hỏi').fill('Xem lịch thử ở đâu?');
  await page.locator('.hc-faq summary').filter({ hasText: 'Xem lịch thử ở đâu?' }).click();
  await page.locator('.hc-faq details[open]').getByText('Xem chính sách liên quan').click();
  await expect(page.locator('.hc-paper h2')).toHaveText('Lịch xem thử');
  await expect(page).toHaveURL(/chapter=lich-hen/);
});

for (const publish of [true, false]) {
  test(publish ? 'room publishing retries media before going live' : 'room draft stays private', async ({ page }) => {
    await session(page, 'LANDLORD');
    await page.setViewportSize({ width: publish ? 390 : 1280, height: 844 });
    const writes: string[] = [];
    await page.route('**/api/rooms', r => {
      writes.push('create');
      return r.fulfill({ json: { id: 88, status: 'DRAFT' } });
    });
    await page.route('**/api/rooms/88/images*', r => {
      const retry = writes.includes('upload');
      writes.push('upload');
      return r.fulfill({ status: retry ? 200 : 400, json: {} });
    });
    await page.route('**/api/rooms/88/status?*', r => {
      writes.push(new URL(r.request().url()).searchParams.get('status') || '');
      return r.fulfill({ json: { status: 'DISPLAYING' } });
    });
    await page.goto('/landlord/rooms/new');
    await page.locator('#roomName').fill('Studio Mai Xanh');
    await page.locator('#area').fill('25');
    await page.locator('#address').fill('Cầu Giấy, Hà Nội');
    await page.locator('#price').fill('3500000');
    if (publish) {
      await page.locator('input[type=file]').setInputFiles('public/home/sunlit-room.jpg');
      await page.getByRole('button', { name: 'Đăng công khai', exact: true }).click();
      const retry = page.getByRole('button', { name: 'Thử lại tệp chưa tải' });
      await expect(retry).toBeEnabled();
      expect(writes).toEqual(['create', 'upload']);
      await retry.click();
    } else {
      await page.getByRole('button', { name: 'Lưu nháp' }).click();
    }
    await expect(page).toHaveURL(/\/landlord\/rooms$/);
    expect(writes).toEqual(publish ? ['create', 'upload', 'upload', 'DISPLAYING'] : ['create']);
  });
}

test('admin can hide a live listing and release it without publishing a draft', async ({ page }) => {
  await session(page, 'ADMIN');
  const room = { id: 8, roomName: 'Studio Mai Xanh', landlordName: 'Chủ trọ', address: 'Cầu Giấy',
    area: 25, price: 3500000, status: 'DISPLAYING', hiddenByAdmin: false };
  await page.route('**/api/admin/rooms?*', r => r.fulfill({ json: {
    content: [room, { ...room, id: 9, roomName: 'Bản nháp riêng', status: 'DRAFT', hiddenByAdmin: false }],
    totalPages: 1, totalElements: 2,
  } }));
  await page.route('**/api/admin/rooms/8/status?*', r => {
    room.hiddenByAdmin = new URL(r.request().url()).searchParams.get('status') === 'TEMPORARILY_HIDDEN';
    room.status = 'TEMPORARILY_HIDDEN';
    return r.fulfill({ json: room });
  });
  await page.goto('/admin/rooms');
  await expect(page.getByText('Bản nháp riêng')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Duyệt' })).toHaveCount(0);
  for (const name of ['Ẩn tin', 'Gỡ hạn chế']) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('button', { name: 'Đồng ý' }).click();
  }
  await expect(page.locator('tbody').getByText('Tạm ẩn', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ẩn tin', exact: true })).toHaveCount(0);
});

test('admin report backdrop covers the viewport across desktop zoom and mobile', async ({ page }) => {
  await session(page, 'ADMIN');
  const report = { id: 54, status: 'PENDING', reporter: account, room: { id: 8, roomName: 'Phòng A' },
    reason: 'Sai giá', createdAt: '2026-12-01' };
  await page.route('**/api/admin/reports?*', route => route.fulfill({ json: { content: [report], totalPages: 1 } }));
  await page.setViewportSize({ width: 1917, height: 975 });
  await page.goto('/admin/reports');
  await page.getByTitle('Xem chi tiết', { exact: true }).click();
  const backdrop = page.locator('.modal-overlay');
  for (const [width, height] of [[1917, 975], [1121, 720], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const box = await backdrop.boundingBox();
      return box && [box.x, box.y, box.width, box.height].map(Math.round);
    }).toEqual([0, 0, width, height]);
  }
  await page.keyboard.press('Escape');
  await expect(backdrop).toHaveCount(0);
});

test('admin can reject a report without a lock option and sends separate notes', async ({ page }) => {
  await session(page, 'ADMIN');
  await page.setViewportSize({ width: 390, height: 680 });
  const report = { id: 54, status: 'PENDING', reporter: account, room: { id: 8, roomName: 'Phòng A' },
    reason: 'Sai giá', createdAt: '2026-12-01' };
  await page.route('**/api/admin/reports?*', route => route.fulfill({ json: { content: [report], totalPages: 1 } }));
  await page.goto('/admin/reports?status=PENDING');
  await page.getByRole('button', { name: 'Bác báo cáo' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('checkbox')).toHaveCount(0);
  await dialog.locator('#resolve-note').fill('Đã kiểm tra giá');
  await dialog.locator('#internal-note').fill('Nội bộ');
  const write = page.waitForRequest(req => req.url().endsWith('/admin/reports/54') && req.method() === 'PUT');
  await dialog.getByText('Gửi kết quả').click();
  expect((await write).postDataJSON()).toEqual({
    status: 'REJECTED', note: 'Đã kiểm tra giá', internalNote: 'Nội bộ', lockLandlord: false, visibleRooms: null,
  });
});

test('invoice dispute shows the amount and stays open on network failure', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route('**/api/v1/invoices/tenant*', route => route.fulfill({ json: { content: [{
    id: 52, contractId: 6, totalAmount: 950000, viewingDepositCredit: 50000, month: 11, year: 2026,
    roomName: 'Phòng A', status: 'PAID', paymentRecipient: 'PLATFORM', payoutStatus: 'WAITING_CHECKIN',
    disbursementUnlockAt: '2099-01-01',
  }], totalPages: 1 } }));
  await page.route('**/api/v1/invoices/52/dispute', route => route.abort());
  await page.goto('/tenant/invoices');
  await page.getByText('Khiếu nại / Giữ tiền cọc').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Hợp đồng #6');
  await expect(dialog).toContainText('1.000.000');
  await dialog.getByRole('textbox').fill('Không nhận được phòng');
  await dialog.getByText('Gửi khiếu nại').click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('textbox')).toHaveValue('Không nhận được phòng');
});

test('free viewing on mobile only opens payment after separate hold approval', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 360, height: 740 });
  let stage = 'VIEWING';
  await page.route('**/api/rental-requests/my-requests*', route => route.fulfill({ json: { content: [{
    id: 17, room: { id: 8, roomName: 'Phòng thử', address: 'HN', price: 3000000 },
    createdAt: '2026-12-01', status: 'ACCEPTED', holdStage: stage, viewingAt: '2020-01-01T01:00:00Z',
    viewingDeposit: 65000, stageDeadline: '2099-01-01T00:00:00Z', landlordPhone: '0901234567',
  }], totalPages: 1 } }));
  await page.route('**/api/rental-requests/17/hold?action=INTEREST', route => {
    stage = 'INTERESTED';
    return route.fulfill({ json: {} });
  });
  await page.goto('/tenant/requests');
  const pay = page.getByRole('button', { name: 'Đặt cọc giữ phòng' });
  await expect(page.getByText('0901234567')).toBeVisible();
  await expect(pay).toHaveCount(0);
  await page.getByRole('button', { name: 'Tôi muốn thuê' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByText('Chờ duyệt giữ phòng')).toBeVisible();
  await expect(pay).toHaveCount(0);
  stage = 'PAYMENT_DUE';
  await page.reload();
  await pay.click();
  await expect(page.getByText('65.000 đ', { exact: true })).toBeVisible();
});

for (const [role, path, apiPath, status, holdStage, label, action] of [
  ['LANDLORD', '/landlord/requests', 'rental-requests/landlord', 'ACCEPTED', 'INTERESTED', 'Duyệt giữ phòng', 'APPROVE'],
  ['ADMIN', '/admin/rental-requests', 'admin/rental-requests', 'DEPOSIT_CONFIRMED', 'REVIEW', 'Gia hạn ký', 'RESUME'],
]) {
  test(role + ' confirms a separate hold decision on mobile', async ({ page }) => {
    await session(page, role);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.route('**/api/' + apiPath + '*', route => route.fulfill({ json: { content: [{
      id: 18, tenant: account, createdAt: '2026-12-01', status, holdStage,
      room: { id: 8, roomName: 'Phòng thử', price: 3000000, landlord: { fullName: 'Chủ trọ' } },
    }], totalPages: 1 } }));
    await page.goto(path);
    await page.getByRole('button', { name: label, exact: true }).click();
    const sent = page.waitForRequest(req => req.url().endsWith('/18/hold?action=' + action));
    await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
    expect((await sent).method()).toBe('PUT');
  });
}

test('direct booking needs no viewing time or immediate transfer', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto('/rooms/8');
  await page.getByRole('button', { name: 'Đặt ngay', exact: true }).click();
  await expect(page.locator('#viewing-time')).toHaveCount(0);
  const sent = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/rental-requests/8'));
  await page.getByRole('button', { name: 'Yêu cầu giữ phòng' }).click();
  expect((await sent).postDataJSON()).toEqual({ directHold: true, message: '' });
});

test('tenant reads the private agreement and draws before signing', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 375, height: 740 });
  const contract = { id: 51, roomName: 'A1', monthlyRent: 2500000, depositAmount: 500000,
    tenantId: 42, landlordName: 'Chủ trọ', startDate: '2030-01-01', endDate: '2031-01-01',
    status: 'PENDING_CONFIRM', documentTitle: 'Bản riêng', documentStyle: 'modern' };
  await page.route('**/api/v1/contracts/tenant?*', route => route.fulfill({ json: { content: [contract], totalPages: 1 } }));
  await page.route('**/api/v1/contracts/51', route => route.fulfill({ json: { ...contract, customTerms: 'Bàn giao hai chìa khóa',
    landlordInk: '0,20 20,40 40,60 60,80 90,40' } }));
  await page.goto('/tenant/contracts');
  await page.getByRole('button', { name: 'Ký xác nhận' }).click();
  await expect(page.getByText('Bàn giao hai chìa khóa')).toBeVisible();
  const submit = page.getByRole('button', { name: 'Đồng ý ký hợp đồng' });
  await expect(submit).toBeDisabled();
  const pad = page.locator('.ink-pad');
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 15, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 110, box.y + 50, { steps: 12 });
  await page.mouse.up();
  await page.locator('.ink-form input').check();
  const sent = page.waitForRequest(req => req.url().endsWith('/tenant/51/confirm'));
  await submit.click();
  expect((await sent).postDataJSON().ink).toMatch(/^\d+,\d+ /);
});

test('landlord imports PDF locally and checks its preview on mobile', async ({ page }) => {
  await session(page, 'LANDLORD');
  await page.setViewportSize({ width: 390, height: 820 });
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.text().includes('fake worker')) errors.push(msg.text()); });
  const pdf = await page.pdf();
  await page.route('**/api/v1/contracts/landlord/fees', r => r.fulfill({ json: { commercialFeesEnabled: false } }));
  await page.route('**/api/rooms/my-listings*', r => r.fulfill({ json: { content: [{ id: 7, roomName: 'A1',
    status: 'DISPLAYING', price: 2000000, roomNumber: 'A1', floorNumber: 1, address: 'HN' }] } }));
  await page.route('**/api/users/profile', r => r.fulfill({ json: { ...account, role: 'LANDLORD',
    phoneNumber: '0901234567', idCardNumber: '123456789', dob: '2000-01-01', hktt: 'HN' } }));
  await page.route('**/api/users/search-tenant*', r => r.fulfill({ json: { ...account, phoneNumber: '0901234568',
    cmnd: '*****1234', dob: '2001-01-01', hktt: 'HN' } }));
  await page.goto('/landlord/contracts');
  await page.getByRole('button', { name: 'Tạo hợp đồng mới' }).first().click();
  await page.locator('[name=tenantEmail]').fill('tenant@example.com');
  await page.getByRole('button', { name: 'Tra cứu' }).click();
  await page.locator('[name=startDate]').fill('2030-01-01');
  await page.locator('[name=endDate]').fill('2031-01-01');
  await page.locator('.document-fields input[type=file]').setInputFiles({ name: 'draft.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByText(/1 trang đã tải/)).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Xem trước và ký' }).click();
  await expect(page.getByAltText('Trang 1')).toBeVisible();
  await expect(page.locator('.ink-pad')).toBeVisible();
  expect(errors).toEqual([]);
});

test('admin can open a hold queue and search pending contracts', async ({ page }) => {
  await session(page, 'ADMIN');
  await page.setViewportSize({ width: 375, height: 760 });
  await page.route('**/api/admin/rental-requests?*', route => route.fulfill({ json: { content: [], totalPages: 0, totalElements: 0 } }));
  await page.goto('/admin/dashboard');
  await page.locator('.hold-queues').getByRole('link', { name: /Cần đối soát/ }).click();
  await expect(page.getByLabel('Lọc yêu cầu')).toHaveValue('stage-REVIEW');
  await page.goto('/admin/contracts');
  await page.getByRole('button', { name: 'Chờ ký', exact: true }).click();
  const search = page.waitForRequest(r => r.url().includes('/contracts/admin?') && r.url().includes('search=123'));
  await page.getByPlaceholder('Mã hợp đồng, tên phòng hoặc hai bên').fill('123');
  expect((await search).url()).toContain('status=PENDING_CONFIRM');
});
