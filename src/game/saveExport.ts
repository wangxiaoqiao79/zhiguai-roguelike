
import type { SaveData, RunState } from './types';



export interface ExportData {
  version: string;
  saveData: SaveData;
  currentRun?: RunState;
  timestamp: number;
}

export function exportSave(saveData: SaveData, currentRun?: RunState): string {
  const exportData: ExportData = {
    version: '1.0.0',
    saveData,
    currentRun,
    timestamp: Date.now()
  };
  
  const jsonString = JSON.stringify(exportData, null, 2);
  return btoa(jsonString);
}

export function importSave(exportString: string): ExportData | null {
  try {
    const jsonString = atob(exportString);
    const data = JSON.parse(jsonString) as ExportData;
    
    if (!data.version || !data.saveData || !data.timestamp) {
      return null;
    }
    
    return data;
  } catch {
    return null;
  }
}

export function generateShareCode(saveData: SaveData): string {
  const data = {
    v: '1',
    c: saveData.completedRuns,
    u: saveData.unlockedCardIds.length,
    r: saveData.unlockedRelicIds.length
  };
  
  return btoa(JSON.stringify(data));
}

export function downloadSave(saveData: SaveData, currentRun?: RunState, filename?: string) {
  const exportString = exportSave(saveData, currentRun);
  const blob = new Blob([exportString], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `zhiguai-save-${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function uploadSave(): Promise<ExportData | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt';
    
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        const result = importSave(content);
        resolve(result);
      };
      reader.onerror = () => {
        resolve(null);
      };
      reader.readAsText(file);
    };
    
    document.body.appendChild(input);
    input.click();
    document.body.removeChild(input);
  });
}

export function copyToClipboard(text: string): boolean {
  try {
    navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    return true;
  }
}

export function validateSaveData(saveData: SaveData | null | undefined): boolean {
  if (!saveData) return false;
  if (typeof saveData.version !== 'string') return false;
  if (typeof saveData.completedRuns !== 'number') return false;
  if (!Array.isArray(saveData.unlockedCardIds)) return false;
  if (!Array.isArray(saveData.unlockedRelicIds)) return false;
  return true;
}

