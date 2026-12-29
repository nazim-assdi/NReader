import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface IncomingReaderFile {
  name: string;
  mimeType: string;
  size: number;
  dataBase64: string;
}

export interface IncomingReaderFileError {
  message: string;
}

export interface NReaderFilesPlugin {
  addListener(
    eventName: 'fileReceived',
    listenerFunc: (file: IncomingReaderFile) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'fileError',
    listenerFunc: (error: IncomingReaderFileError) => void,
  ): Promise<PluginListenerHandle>;
}

export const NReaderFiles = registerPlugin<NReaderFilesPlugin>('NReaderFiles');
