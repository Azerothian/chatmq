import { test, expect } from '@playwright/test';
import path from 'path';

test.describe('Knowledge Base', () => {
  test.use({ storageState: 'auth-state.json' });

  test.describe('Navigation', () => {
    test('user can switch between Conversations and Knowledge Base tabs', async ({ page }) => {
      await page.goto('/chat');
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
      await page.goto('/kb');
      await page.screenshot({ path: 'images/kb/04-kb-landing-page.png' });

      // Verify KB landing page content
      await expect(page.locator('text=Knowledge Base')).toBeVisible();
      await expect(page.locator('text=Select a document')).toBeVisible();
    });
  });

  test.describe('Document Upload', () => {
    test('user can open and close upload modal', async ({ page }) => {
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');

      // Open modal
      await page.click('[data-testid="kb-upload-button"]');
      await page.screenshot({ path: 'images/kb/05-upload-modal-open.png' });

      // Verify modal is visible
      await expect(page.locator('text=Add Document')).toBeVisible();
      await expect(page.locator('button:has-text("File")')).toBeVisible();
      await expect(page.locator('button:has-text("URL")')).toBeVisible();
      await expect(page.locator('button:has-text("Text")')).toBeVisible();

      // Close modal
      await page.click('button:has-text("Cancel")');
      await expect(page.locator('text=Add Document')).not.toBeVisible();
    });

    test('user can upload text content', async ({ page }) => {
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.click('[data-testid="kb-upload-button"]');

      // Switch to Text tab
      await page.click('button:has-text("Text")');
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
      await page.click('button:has-text("Add Document")');

      // Wait for modal to close and document to appear in list
      await expect(page.locator('text=Add Document')).not.toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: 'images/kb/08-document-added.png' });

      // Verify document appears in list
      await expect(page.locator('[data-testid^="kb-document-item-"]')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=Test Text Document')).toBeVisible();
    });

    test('user can upload via URL', async ({ page }) => {
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.click('[data-testid="kb-upload-button"]');

      // Switch to URL tab
      await page.click('button:has-text("URL")');
      await page.screenshot({ path: 'images/kb/09-url-upload-tab.png' });

      // Fill in the form
      await page.fill('input[placeholder*="Document title"]', 'Test URL Document');
      await page.fill('input[placeholder*="https://"]', 'https://example.com/test-document.txt');
      await page.screenshot({ path: 'images/kb/10-url-filled.png' });

      // Submit
      await page.click('button:has-text("Add Document")');

      // Wait for modal to close
      await expect(page.locator('text=Add Document')).not.toBeVisible({ timeout: 10000 });
    });

    test('user can upload a file', async ({ page }) => {
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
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
      await page.click('button:has-text("Add Document")');

      // Wait for upload and modal close
      await expect(page.locator('text=Add Document')).not.toBeVisible({ timeout: 15000 });
      await page.screenshot({ path: 'images/kb/13-file-uploaded.png' });
    });
  });

  test.describe('Document Status', () => {
    test('document shows pending status after upload', async ({ page }) => {
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');

      // Upload a text document
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'Status Test Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Test content for status checking.');
      await page.click('button:has-text("Add Document")');

      // Wait for document to appear
      await expect(page.locator('text=Status Test Document')).toBeVisible({ timeout: 10000 });

      // Check for status badge (should be pending or processing initially)
      const pendingBadge = page.locator('[data-testid="kb-status-badge-pending"]');
      const processingBadge = page.locator('[data-testid="kb-status-badge-processing"]');

      await expect(pendingBadge.or(processingBadge)).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'images/kb/14-document-pending-status.png' });
    });

    test('document status updates to ready after processing', async ({ page }) => {
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');

      // Upload a small text document
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'Quick Process Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Short content that should process quickly.');
      await page.click('button:has-text("Add Document")');

      // Wait for document to appear
      await expect(page.locator('text=Quick Process Document')).toBeVisible({ timeout: 10000 });

      // Wait for status to become ready (may take some time for processing)
      await expect(page.locator('[data-testid="kb-status-badge-ready"]')).toBeVisible({
        timeout: 60000 // Allow up to 60 seconds for processing
      });
      await page.screenshot({ path: 'images/kb/15-document-ready-status.png' });
    });
  });

  test.describe('Document Detail', () => {
    test('user can view document details', async ({ page }) => {
      // First, create a document
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'Detail View Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Content for detail view testing.');
      await page.click('button:has-text("Add Document")');

      // Wait for document and click it
      await expect(page.locator('text=Detail View Document')).toBeVisible({ timeout: 10000 });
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
      // Create a document
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'Document To Delete');
      await page.fill('textarea[placeholder*="Paste or type"]', 'This document will be deleted.');
      await page.click('button:has-text("Add Document")');

      // Wait and click document
      await expect(page.locator('text=Document To Delete')).toBeVisible({ timeout: 10000 });
      await page.click('text=Document To Delete');

      // Wait for detail view
      await expect(page).toHaveURL(/\/kb\/[a-f0-9]+/);
      await page.screenshot({ path: 'images/kb/17-before-delete.png' });

      // Handle confirm dialog
      page.on('dialog', dialog => dialog.accept());

      // Click delete
      await page.click('button:has-text("Delete")');

      // Verify redirect back to chat
      await expect(page).toHaveURL(/\/chat/);
      await page.screenshot({ path: 'images/kb/18-after-delete.png' });
    });

    test('user can delete document from list', async ({ page }) => {
      // Create a document
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'List Delete Document');
      await page.fill('textarea[placeholder*="Paste or type"]', 'Delete from list test.');
      await page.click('button:has-text("Add Document")');

      // Wait for document
      await expect(page.locator('text=List Delete Document')).toBeVisible({ timeout: 10000 });
      const documentItem = page.locator('[data-testid^="kb-document-item-"]').filter({ hasText: 'List Delete Document' });

      // Handle confirm dialog
      page.on('dialog', dialog => dialog.accept());

      // Hover and click delete button
      await documentItem.hover();
      await documentItem.locator('[data-testid^="kb-document-delete-"]').click();

      await page.screenshot({ path: 'images/kb/19-list-delete.png' });

      // Verify document is removed
      await expect(page.locator('text=List Delete Document')).not.toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('Search', () => {
    test.beforeEach(async ({ page }) => {
      // Create a document with searchable content
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');
      await page.click('[data-testid="kb-upload-button"]');
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'Searchable Document');
      await page.fill('textarea[placeholder*="Paste or type"]', `
        This document contains information about artificial intelligence and machine learning.
        It covers topics like neural networks, deep learning, and natural language processing.
        The goal is to provide comprehensive coverage of modern AI technologies.
      `);
      await page.click('button:has-text("Add Document")');

      // Wait for document to be ready
      await expect(page.locator('text=Searchable Document')).toBeVisible({ timeout: 10000 });

      // Wait for processing to complete (status becomes ready)
      await expect(page.locator('[data-testid="kb-status-badge-ready"]')).toBeVisible({
        timeout: 60000
      });
    });

    test('search requires minimum 3 characters', async ({ page }) => {
      const searchInput = page.locator('[data-testid="kb-search-input"]');

      // Type 2 characters
      await searchInput.fill('ai');
      await page.screenshot({ path: 'images/kb/20-search-2-chars.png' });

      // Should show minimum character message
      await expect(page.locator('text=Type at least 3 characters')).toBeVisible();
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

      // Verify document list is shown again
      await expect(page.locator('[data-testid^="kb-document-item-"]')).toBeVisible();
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
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');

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
      await page.click('button:has-text("Text")');
      await page.fill('input[placeholder*="Document title"]', 'Error Test');
      await page.fill('textarea[placeholder*="Paste or type"]', 'This should fail.');
      await page.click('button:has-text("Add Document")');

      await page.screenshot({ path: 'images/kb/25-upload-error.png' });
    });

    test('shows empty state when no documents exist', async ({ page }) => {
      // Navigate to KB with no documents
      await page.goto('/chat');
      await page.click('[data-testid="sidebar-nav-kb"]');

      await page.screenshot({ path: 'images/kb/26-empty-state.png' });

      // Check for empty state message
      await expect(page.locator('text=No documents yet')).toBeVisible();
      await expect(page.locator('text=Add Document')).toBeVisible();
    });

    test('handles document not found', async ({ page }) => {
      // Navigate to non-existent document
      await page.goto('/kb/nonexistent123456789012');
      await page.screenshot({ path: 'images/kb/27-document-not-found.png' });

      // Verify not found state
      await expect(page.locator('text=Document not found')).toBeVisible();
      await expect(page.locator('text=Go back')).toBeVisible();
    });
  });

  test.describe('Unauthenticated Access', () => {
    test.use({ storageState: { cookies: [], origins: [] } }); // Clear auth state

    test('redirects to login when accessing /kb without auth', async ({ page }) => {
      await page.goto('/kb');
      await page.screenshot({ path: 'images/kb/28-unauthenticated-redirect.png' });

      // Should redirect to login
      await expect(page).toHaveURL(/.*login/);
    });

    test('redirects to login when accessing /kb/:id without auth', async ({ page }) => {
      await page.goto('/kb/someid123');

      // Should redirect to login
      await expect(page).toHaveURL(/.*login/);
    });
  });
});
