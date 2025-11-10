import * as cheerio from 'cheerio';
import puppeteer from 'puppeteer';

export interface WebContent {
  title: string;
  url: string;
  content: string;
  extractedAt: Date;
  wordCount: number;
}

export async function extractWebContent(url: string): Promise<WebContent> {
  try {
    // Validate URL
    if (!isValidUrl(url)) {
      throw new Error('Invalid URL format');
    }

    console.log(`Extracting content from: ${url}`);

    // Launch browser
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    try {
      const page = await browser.newPage();
      
      // Set user agent to avoid blocking
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      // Navigate to the page
      await page.goto(url, { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      // Get page content
      const html = await page.content();
      
      // Extract content using cheerio
      const $ = cheerio.load(html);
      
      // Remove script and style elements
      $('script, style, nav, header, footer, aside, .advertisement, .ads').remove();
      
      // Extract title
      const title = $('title').text().trim() || 
                   $('h1').first().text().trim() || 
                   'Untitled Document';
      
      // Extract main content
      let content = '';
      
      // Try to find main content areas
      const contentSelectors = [
        'main',
        'article',
        '.content',
        '.post-content',
        '.entry-content',
        '.article-content',
        '#content',
        '.main-content'
      ];
      
      let mainContent = null;
      for (const selector of contentSelectors) {
        mainContent = $(selector);
        if (mainContent.length > 0) {
          break;
        }
      }
      
      if (mainContent && mainContent.length > 0) {
        content = mainContent.text();
      } else {
        // Fallback: extract from body
        content = $('body').text();
      }
      
      // Clean up content
      content = cleanText(content);
      
      const wordCount = content.split(/\s+/).filter(word => word.length > 0).length;
      
      if (wordCount < 50) {
        throw new Error('Insufficient content extracted from the webpage');
      }
      
      const result: WebContent = {
        title: title.substring(0, 200), // Limit title length
        url,
        content: content.substring(0, 50000), // Limit content to 50k chars
        extractedAt: new Date(),
        wordCount
      };
      
      console.log(`Successfully extracted ${wordCount} words from: ${title}`);
      
      return result;
      
    } finally {
      await browser.close();
    }
    
  } catch (error) {
    console.error('Web content extraction error:', error);
    throw new Error(`Failed to extract content from URL: ${(error as Error).message}`);
  }
}

function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

function cleanText(text: string): string {
  return text
    .replace(/\s+/g, ' ') // Replace multiple whitespace with single space
    .replace(/\n\s*\n/g, '\n') // Remove empty lines
    .trim();
}

export function validateWebUrl(url: string): boolean {
  if (!url || typeof url !== 'string') {
    return false;
  }
  
  // Basic URL validation
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}
