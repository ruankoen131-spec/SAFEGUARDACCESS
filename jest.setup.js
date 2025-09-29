import '@testing-library/jest-dom/extend-expect';
import { TextEncoder, TextDecoder } from 'whatwg-url';

// Polyfill for TextEncoder and TextDecoder
if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder;
}
if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = TextDecoder;
}
