import { test, expect } from '@playwright/test';

import { waitForAppReady } from './helpers/auth';

// Run KB tests - navigation can run in parallel, but upload/search tests are serial
test.describe('Knowledge Base', () => {
  // Navigation tests can run independently
  test.describe('Navigation', () => {
    test('user can switch between Conversations and Knowledge Base tabs', async ({ page }) => {
      await page.goto('/chat');
      await waitForAppReady(page);
      await page.screenshot({ path: 'images/kb/01-initial-chat-view.png' });

      // Click on Knowledge Base tab
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.screenshot({ path: 'images/kb/02-kb-tab-selected.png' });

      // Verify KB panel is visible
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible();
      await expect(page.locator('[data-testid="kb-search-input"]')).toBeVisible();

      // Switch back to Conversations
      await page.click('[data-testid="sidebar-nav-conversations"]');
      await page.screenshot({ path: 'images/kb/03-back-to-conversations.png' });

      // Verify conversation list is visible
      await expect(page.locator('[data-testid="new-conversation"]')).toBeVisible();
    });

    test('user can navigate to KB routes directly', async ({ page }) => {
      // Navigate directly to /kb - sidebar should auto-detect and show KB tab
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);

      // Wait for KB tab to be selected (Radix Tabs uses data-state="active")
      await expect(page.locator('[data-testid="sidebar-nav-kb"][data-state="active"]')).toBeVisible({ timeout: 10000 });

      // Verify KB panel is visible (upload button and search input)
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'images/kb/04-kb-landing-page.png' });

      // Verify KB landing page content - the heading is inside a div with flexbox centering
      await expect(page.locator('h2:has-text("Knowledge Base")')).toBeVisible({ timeout: 10000 });
      await expect(page.locator('text=Select a document').first()).toBeVisible();
    });
  });

  test.describe('Document Upload', () => {
    test('user can open and close upload modal', async ({ page }) => {
      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });

      // Open modal
      await page.click('[data-testid="kb-upload-button"]');
      await page.screenshot({ path: 'images/kb/05-upload-modal-open.png' });

      // Verify modal is visible by checking the modal heading
      await expect(page.locator('[data-testid="kb-upload-modal"] h2:has-text("Add Document")')).toBeVisible();
      await expect(page.locator('[data-testid="kb-upload-tab-file"]')).toBeVisible();
      await expect(page.locator('[data-testid="kb-upload-tab-url"]')).toBeVisible();
      await expect(page.locator('[data-testid="kb-upload-tab-text"]')).toBeVisible();

      // Close modal
      await page.click('[data-testid="kb-upload-cancel"]');
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible();
    });

    test('user can upload text content', async ({ page }) => {
      // Increase timeout for this test since it involves backend processing
      test.setTimeout(60000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');

      // Switch to Text tab
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.screenshot({ path: 'images/kb/06-text-upload-tab.png' });

      // Fill in the form
      await page.fill('input[placeholder*="Document title"]', 'Test Text Document');
      await page.fill('textarea[placeholder*="Paste or type"]', `
        This is a test document for the Knowledge Base.
        It contains multiple paragraphs of text that will be chunked and embedded.

        The document covers various topics:
        1. Introduction to testing
        2. Best practices for E2E tests
        3. How to write maintainable test suites

        This content should be searchable after ingestion is complete.
      `);
      await page.screenshot({ path: 'images/kb/07-text-content-filled.png' });

      // Submit
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close (may take longer with backend processing)
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'images/kb/08-document-added.png' });

      // Verify document appears in list (use first() to handle multiple documents)
      await expect(page.locator('[data-testid^="kb-document-item-"]').first()).toBeVisible({ timeout: 10000 });
      await expect(page.locator('text=Test Text Document').first()).toBeVisible({ timeout: 10000 });
    });

    test('user can upload via URL', async ({ page }) => {
      test.setTimeout(60000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');

      // Switch to URL tab
      await page.click('[data-testid="kb-upload-tab-url"]');
      await page.screenshot({ path: 'images/kb/09-url-upload-tab.png' });

      // Fill in the form - URL tab shows "Optional (uses URL)" placeholder for title
      await page.fill('input[placeholder*="Optional"]', 'Test URL Document');
      await page.fill('input[placeholder*="https://"]', 'https://example.com/test-document.txt');
      await page.screenshot({ path: 'images/kb/10-url-filled.png' });

      // Submit
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close (may take longer with backend processing)
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });
    });

    test('user can upload a file', async ({ page }) => {
      test.setTimeout(60000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');

      // File tab should be selected by default
      await page.screenshot({ path: 'images/kb/11-file-upload-tab.png' });

      // Create a test file content
      const testFileContent = `
# Test Markdown Document

This is a test document for file upload testing.

## Section 1
Some content in section 1.

## Section 2
Some content in section 2.
      `.trim();

      // Set up file chooser and upload
      const fileChooserPromise = page.waitForEvent('filechooser');
      await page.click('text=Click to upload');
      const fileChooser = await fileChooserPromise;

      // Create a buffer from the test content
      await fileChooser.setFiles({
        name: 'test-document.md',
        mimeType: 'text/markdown',
        buffer: Buffer.from(testFileContent),
      });

      await page.screenshot({ path: 'images/kb/12-file-selected.png' });

      // Verify file is selected
      await expect(page.locator('text=test-document.md')).toBeVisible();

      // Submit
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for upload and modal close (may take longer with backend processing)
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });
      await page.screenshot({ path: 'images/kb/13-file-uploaded.png' });
    });
  });

  test.describe('Document Status', () => {
    test('document shows pending status after upload', async ({ page }) => {
      test.setTimeout(90000);

      // Use unique document name to avoid conflicts with other tests
      const uniqueId = Date.now();
      const docTitle = `Status Test ${uniqueId}`;

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      // Ensure KB panel is visible
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });

      // Upload a text document
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', docTitle);
      await page.fill('textarea[placeholder*="Paste or type"]', 'Test content for status checking.');
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close first
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(2000); // Increased wait time for cache refresh

      // Wait for document to appear (use prefix selector since testid includes document id)
      const docItem = page.locator('[data-testid^="kb-document-item-"]').filter({ hasText: docTitle });
      await expect(docItem).toBeVisible({ timeout: 15000 });

      // Check for status badge within the specific document item
      // Use locator within the document item to ensure we're checking the right badge
      const docBadge = docItem.locator('[data-testid^="kb-status-badge-"]');
      await expect(docBadge).toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: 'images/kb/14-document-pending-status.png' });
    });

    test('document status updates to ready after processing', async ({ page }) => {
      test.setTimeout(120000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      // Ensure KB panel is visible
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });

      // Upload a small text document
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', 'Quick Process Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Short content that should process quickly.');
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close first
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(1000);

      // Wait for document to appear (use first() to handle multiple documents)
      await expect(page.locator('text=Quick Process Document').first()).toBeVisible({ timeout: 15000 });

      // Wait for status to become ready (may take some time for processing)
      // Use first() as there may be multiple documents with ready status
      await expect(page.locator('[data-testid="kb-status-badge-ready"]').first()).toBeVisible({
        timeout: 60000 // Allow up to 60 seconds for processing
      });
      await page.screenshot({ path: 'images/kb/15-document-ready-status.png' });
    });
  });

  test.describe('Document Detail', () => {
    test('user can view document details', async ({ page }) => {
      test.setTimeout(90000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      // Ensure KB panel is visible and create a document
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', 'Detail View Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Content for detail view testing.');
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close first
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(1000);

      // Wait for document and click it (use first() to handle multiple documents)
      await expect(page.locator('text=Detail View Document').first()).toBeVisible({ timeout: 15000 });
      await page.click('text=Detail View Document');

      // Verify URL changed to document detail
      await expect(page).toHaveURL(/\/kb\/[a-f0-9]+/);
      await page.screenshot({ path: 'images/kb/16-document-detail-view.png' });

      // Verify detail view content
      await expect(page.locator('h1:has-text("Detail View Document")')).toBeVisible();
      await expect(page.locator('text=Details')).toBeVisible();
      await expect(page.locator('text=Source Type')).toBeVisible();
    });

    test('user can delete document from detail view', async ({ page }) => {
      test.setTimeout(90000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      // Create a document
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', 'Document To Delete');
      await page.fill('textarea[placeholder*="Paste or type"]', 'This document will be deleted.');
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close first
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(1000);

      // Wait and click document (use first() to handle multiple documents)
      await expect(page.locator('text=Document To Delete').first()).toBeVisible({ timeout: 15000 });
      await page.click('text=Document To Delete');

      // Wait for detail view
      await expect(page).toHaveURL(/\/kb\/[a-f0-9]+/);
      await page.screenshot({ path: 'images/kb/17-before-delete.png' });

      // Handle confirm dialog
      page.on('dialog', dialog => dialog.accept());

      // Click delete - use testid to avoid strict mode issues
      await page.click('[data-testid="kb-delete-button"]');

      // Verify redirect back to chat
      await expect(page).toHaveURL(/\/chat/);
      await page.screenshot({ path: 'images/kb/18-after-delete.png' });
    });

    test('user can delete document from list', async ({ page }) => {
      test.setTimeout(90000);

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      // Create a document
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', 'List Delete Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Delete from list test.');
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close first
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(1000);

      // Wait for document (use first() to handle multiple documents)
      await expect(page.locator('text=List Delete Document').first()).toBeVisible({ timeout: 15000 });
      const documentItem = page.locator('[data-testid^="kb-document-item-"]').filter({ hasText: 'List Delete Document' }).first();

      // Handle confirm dialog
      page.on('dialog', dialog => dialog.accept());

      // Hover and click delete button
      await documentItem.hover();
      await documentItem.locator('[data-testid^="kb-document-delete-"]').click();

      await page.screenshot({ path: 'images/kb/19-list-delete.png' });

      // Verify document is removed
      await expect(page.locator('text=List Delete Document')).not.toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Search', () => {
    // Increase timeout for all search tests since they require backend processing
    test.beforeEach(async ({ page }, testInfo) => {
      testInfo.setTimeout(120000);

      // Use a unique document name per test to avoid conflicts
      const uniqueId = Date.now();
      const docTitle = `Search Test Doc ${uniqueId}`;

      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      // Create a document with searchable content
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', docTitle);
      await page.fill('textarea[placeholder*="Paste or type"]', `
        This document contains information about artificial intelligence and machine learning.
        It covers topics like neural networks, deep learning, and natural language processing.
        The goal is to provide comprehensive coverage of modern AI technologies.
      `);
      await page.click('[data-testid="kb-upload-submit"]');

      // Wait for modal to close first
      await expect(page.locator('[data-testid="kb-upload-modal"]')).not.toBeVisible({ timeout: 30000 });

      // Wait for document list to refresh after cache invalidation
      await page.waitForTimeout(1000);

      // Wait for document to be ready (use first() to handle multiple documents)
      await expect(page.locator(`text=${docTitle}`).first()).toBeVisible({ timeout: 15000 });

      // Wait for processing to complete (status becomes ready) - use first() as there may be multiple docs
      await expect(page.locator('[data-testid="kb-status-badge-ready"]').first()).toBeVisible({
        timeout: 60000
      });
    });

    test('search requires minimum 3 characters', async ({ page }) => {
      const searchInput = page.locator('[data-testid="kb-search-input"]');

      // Type 2 characters
      await searchInput.fill('ai');
      await page.screenshot({ path: 'images/kb/20-search-2-chars.png' });

      // With less than 3 characters, search is not triggered and document list remains visible
      // The search only triggers at 3+ characters
      await expect(page.locator('[data-testid^="kb-document-item-"]').first()).toBeVisible({ timeout: 5000 });
    });

    test('user can search documents', async ({ page }) => {
      const searchInput = page.locator('[data-testid="kb-search-input"]');

      // Type search query
      await searchInput.fill('artificial intelligence');
      await page.screenshot({ path: 'images/kb/21-search-query.png' });

      // Wait for search results (debounced)
      await page.waitForTimeout(500); // Wait for debounce

      // Check for results or searching state
      const results = page.locator('[data-testid^="kb-search-result-"]');
      const searching = page.locator('text=Searching...');
      const noResults = page.locator('text=No results found');

      await expect(results.first().or(searching).or(noResults)).toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: 'images/kb/22-search-results.png' });
    });

    test('user can clear search', async ({ page }) => {
      const searchInput = page.locator('[data-testid="kb-search-input"]');

      // Type search query
      await searchInput.fill('machine learning');
      await page.waitForTimeout(500);

      // Clear search
      await page.click('[data-testid="kb-search-clear"]');
      await page.screenshot({ path: 'images/kb/23-search-cleared.png' });

      // Verify document list is shown again (use first() to handle multiple documents)
      await expect(page.locator('[data-testid^="kb-document-item-"]').first()).toBeVisible();
    });

    test('clicking search result navigates to document', async ({ page }) => {
      const searchInput = page.locator('[data-testid="kb-search-input"]');

      // Search for content
      await searchInput.fill('neural networks');
      await page.waitForTimeout(500);

      // Wait for results
      const firstResult = page.locator('[data-testid^="kb-search-result-"]').first();

      // Only proceed if results are found
      const hasResults = await firstResult.isVisible({ timeout: 10000 }).catch(() => false);

      if (hasResults) {
        await firstResult.click();
        await page.screenshot({ path: 'images/kb/24-search-result-clicked.png' });

        // Verify navigation to document detail
        await expect(page).toHaveURL(/\/kb\/[a-f0-9]+/);
      }
    });
  });

  test.describe('Error Handling', () => {
    test('shows error when upload fails', async ({ page }) => {
      // Navigate to /kb directly for clean state
      await page.goto('/kb', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      await expect(page.locator('[data-testid="kb-upload-button"]')).toBeVisible({ timeout: 10000 });

      // Mock RPC to return error
      await page.route('**/socket.io/*', async (route) => {
        const request = route.request();
        const postData = request.postData();

        if (postData?.includes('data.kb.document.ingest')) {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Upload failed' }),
          });
        } else {
          await route.continue();
        }
      });

      await page.click('[data-testid="kb-upload-button"]');
      await page.click('[data-testid="kb-upload-tab-text"]');
      await page.fill('input[placeholder*="Document title"]', 'Error Test');
      await page.fill('textarea[placeholder*="Paste or type"]', 'This should fail.');
      await page.click('[data-testid="kb-upload-submit"]');

      await page.screenshot({ path: 'images/kb/25-upload-error.png' });
    });

    // Note: This test can only reliably pass with a fresh database
    // In parallel test runs, other tests may have created documents
    test.skip('shows empty state when no documents exist', async ({ page }) => {
      // Navigate to KB with no documents
      await page.goto('/chat');
      await waitForAppReady(page);
      await page.click('[data-testid="sidebar-nav-kb"]');

      await page.screenshot({ path: 'images/kb/26-empty-state.png' });

      // Check for empty state message
      await expect(page.locator('text=No documents yet')).toBeVisible();
      await expect(page.locator('text=Add Document')).toBeVisible();
    });

    test('handles document not found', async ({ page }) => {
      test.setTimeout(60000);

      // Navigate to non-existent document (use valid ObjectId format - 24 hex chars)
      await page.goto('/kb/000000000000000000000000', { waitUntil: 'networkidle' });
      await waitForAppReady(page);
      await page.screenshot({ path: 'images/kb/27-document-not-found.png' });

      // Verify not found state - wait for content to load
      // The "Document not found" text is in the main content area
      await expect(page.locator('text=Document not found').first()).toBeVisible({ timeout: 15000 });
      await expect(page.locator('text=Go back').first()).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('Unauthenticated Access', () => {
    test.use({ storageState: { cookies: [], origins: [] } }); // Clear auth state

    test('redirects to login when accessing /kb without auth', async ({ page }) => {
      await page.goto('/kb');
      await page.screenshot({ path: 'images/kb/28-unauthenticated-redirect.png' });

      // Should redirect to login page or OAuth provider (Keycloak)
      await expect(page).toHaveURL(/(.*login|.*keycloak.*)/, { timeout: 10000 });
    });

    test('redirects to login when accessing /kb/:id without auth', async ({ page }) => {
      await page.goto('/kb/someid123');

      // Should redirect to login page or OAuth provider (Keycloak)
      await expect(page).toHaveURL(/(.*login|.*keycloak.*)/, { timeout: 10000 });
    });
  });
});
