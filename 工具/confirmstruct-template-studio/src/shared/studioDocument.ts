export interface StudioTextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StudioLine {
  orientation: "horizontal" | "vertical";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface StudioPage {
  pageNumber: number;
  width: number;
  height: number;
  textItems: StudioTextItem[];
  lines: StudioLine[];
}

export interface StudioDocument {
  fileName: string;
  pages: StudioPage[];
}

export interface SectionTable {
  columns: string[];
  rows: string[][];
}
