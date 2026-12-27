import { type Locator, type Page } from '@playwright/test';

/**
 * Component object for Grama Mart's dual floating Voice & Chat Assistant buttons and panels.
 * Per playwright-automation skill: returns locators/state only; assertions live in tests.
 */
export class AssistantComponent {
  readonly voiceFab: Locator;
  readonly chatFab: Locator;
  readonly voiceHeading: Locator;
  readonly chatHeading: Locator;
  readonly chatInput: Locator;
  readonly sendButton: Locator;
  readonly clearChatButton: Locator;
  readonly minimizeChatButton: Locator;
  readonly closeChatButton: Locator;
  readonly closeVoiceButton: Locator;

  constructor(private readonly page: Page) {
    this.voiceFab = page.getByRole('button', { name: /Voice Assistant/i });
    this.chatFab = page.getByRole('button', { name: /Chat Assistant/i });
    this.voiceHeading = page.getByText('Grama Mart Voice');
    this.chatHeading = page.getByText('Grama Mart Assistant', { exact: true });
    this.chatInput = page.getByPlaceholder(/Ask about rice|ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ|हिंदी में पूछें/i);
    this.sendButton = page.getByRole('button', { name: 'Send message' });
    this.clearChatButton = page.getByRole('button', { name: 'Clear chat' });
    this.minimizeChatButton = page.getByRole('button', { name: 'Minimize chat' });
    this.closeChatButton = page.getByRole('button', { name: 'Close chat' });
    this.closeVoiceButton = page.getByRole('button', { name: 'Close voice assistant' });
  }

  async openChat(): Promise<void> {
    await this.chatFab.click();
  }

  async openVoice(): Promise<void> {
    await this.voiceFab.click();
  }

  async sendMessage(text: string): Promise<void> {
    await this.chatInput.fill(text);
    await this.sendButton.click();
  }
}
