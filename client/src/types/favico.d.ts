declare module 'favico.js' {
  export interface FavicoOptions {
    bgColor?: string;
    textColor?: string;
    fontFamily?: string;
    fontStyle?: string;
    type?: string;
    position?: string;
    animation?: string;
    elementId?: string | false;
    dataUrl?: (url: string) => void;
  }

  export default class Favico {
    constructor(options?: FavicoOptions);
    badge(number: number): void;
    image(imageElement: HTMLElement): void;
    video(videoElement: HTMLElement): void;
    webcam(): void;
    reset(): void;
  }
}
