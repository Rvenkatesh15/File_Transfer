import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import { formatFileSize, getFileTypeInfo } from './utils/fileUtils';

function createMockFile(name, size, type = '') {
  const content = new Uint8Array(size);
  return new File([content], name, { type, lastModified: 1700000000000 });
}

describe('fileUtils', () => {
  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1024)).toBe('1 KB');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1048576)).toBe('1 MB');
  });

  it('recognizes all required file formats', () => {
    const samples = [
      ['archive.zip', 'application/zip', 'ZIP'],
      ['notes.txt', 'text/plain', 'TXT'],
      ['report.pdf', 'application/pdf', 'PDF'],
      ['legacy.doc', 'application/msword', 'DOC'],
      [
        'modern.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'DOCX',
      ],
      ['data.csv', 'text/csv', 'CSV'],
      ['config.json', 'application/json', 'JSON'],
      ['photo.jpg', 'image/jpeg', 'JPG'],
      ['graphic.png', 'image/png', 'PNG'],
    ];

    for (const [name, mime, expectedLabel] of samples) {
      const info = getFileTypeInfo(createMockFile(name, 100, mime));
      expect(info.valid).toBe(true);
      expect(info.label).toBe(expectedLabel);
    }
  });
});

describe('File Manager App', () => {
  it('renders heading, description, Choose Files button, and empty state', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'File Manager' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Select and manage files from your device.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Choose Files' })
    ).toBeInTheDocument();
    expect(screen.getByText('No files selected yet')).toBeInTheDocument();
  });

  it('allows selecting multiple valid files and displays metadata and totals', () => {
    render(<App />);

    const fileInput = screen.getByLabelText('Select files from device');
    const files = [
      createMockFile('report.pdf', 2048, 'application/pdf'),
      createMockFile('photo.png', 1024, 'image/png'),
      createMockFile('data.csv', 512, 'text/csv'),
    ];

    fireEvent.change(fileInput, { target: { files } });

    expect(screen.queryByText('No files selected yet')).not.toBeInTheDocument();
    expect(screen.getByText('report.pdf')).toBeInTheDocument();
    expect(screen.getByText('photo.png')).toBeInTheDocument();
    expect(screen.getByText('data.csv')).toBeInTheDocument();

    expect(screen.getByTestId('total-file-count')).toHaveTextContent('3 files');
    expect(screen.getByTestId('total-file-size')).toHaveTextContent('3.5 KB');
  });

  it('supports drag-and-drop file selection', () => {
    render(<App />);

    const dropzone = screen.getByLabelText('File upload dropzone');
    const dropped = [
      createMockFile('archive.zip', 4096, 'application/zip'),
      createMockFile('config.json', 1024, 'application/json'),
    ];

    fireEvent.dragEnter(dropzone);
    expect(screen.getByText('Drop your files here')).toBeInTheDocument();

    fireEvent.drop(dropzone, { dataTransfer: { files: dropped } });
    expect(screen.getByText('archive.zip')).toBeInTheDocument();
    expect(screen.getByText('config.json')).toBeInTheDocument();
    expect(screen.getByTestId('total-file-count')).toHaveTextContent('2 files');
    expect(screen.getByTestId('total-file-size')).toHaveTextContent('5 KB');
  });

  it('removes individual files and clears all files', () => {
    render(<App />);

    const fileInput = screen.getByLabelText('Select files from device');
    fireEvent.change(fileInput, {
      target: {
        files: [
          createMockFile('notes.txt', 1024, 'text/plain'),
          createMockFile('doc.docx', 2048, ''),
        ],
      },
    });

    const removeNotesBtn = screen.getByRole('button', {
      name: 'Remove notes.txt',
    });
    fireEvent.click(removeNotesBtn);

    expect(screen.queryByText('notes.txt')).not.toBeInTheDocument();
    expect(screen.getByText('doc.docx')).toBeInTheDocument();
    expect(screen.getByTestId('total-file-count')).toHaveTextContent('1 file');
    expect(screen.getByTestId('total-file-size')).toHaveTextContent('2 KB');

    fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
    expect(screen.getByText('No files selected yet')).toBeInTheDocument();
  });

  it('rejects unsupported file types gracefully while keeping valid files', () => {
    render(<App />);

    const fileInput = screen.getByLabelText('Select files from device');
    fireEvent.change(fileInput, {
      target: {
        files: [
          createMockFile('malware.exe', 1000, 'application/x-msdownload'),
          createMockFile('valid.jpg', 2048, 'image/jpeg'),
        ],
      },
    });

    const alert = screen.getByRole('alert');
    expect(within(alert).getByText(/malware\.exe/)).toBeInTheDocument();
    expect(screen.getByText('valid.jpg')).toBeInTheDocument();
    expect(screen.getByTestId('total-file-count')).toHaveTextContent('1 file');

    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss notification' })
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('snapshots live FileList before clearing input value', () => {
    render(<App />);

    const fileInput = screen.getByLabelText('Select files from device');
    const liveFileList = [createMockFile('bundle.zip', 3072, 'application/zip')];
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      get: () => liveFileList,
    });
    Object.defineProperty(fileInput, 'value', {
      configurable: true,
      get: () => '',
      set: (nextVal) => {
        if (nextVal === '') {
          // Simulate real browser behavior where setting input.value = '' clears the live FileList.
          liveFileList.length = 0;
        }
      },
    });

    fireEvent.change(fileInput);

    expect(screen.getByText('bundle.zip')).toBeInTheDocument();
    expect(screen.getByTestId('total-file-count')).toHaveTextContent('1 file');
    expect(screen.getByTestId('total-file-size')).toHaveTextContent('3 KB');
  });

  it('allows pasting up to 1,000 lines of code, copying, validating limit, and clearing', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(<App />);

    const textarea = screen.getByLabelText('Code snippet text box');
    const thousandLines = Array.from(
      { length: 1000 },
      (_, idx) => `const line${idx + 1} = ${idx + 1};`
    ).join('\n');

    fireEvent.change(textarea, { target: { value: thousandLines } });
    expect(screen.getByTestId('snippet-line-count')).toHaveTextContent(
      '1,000 / 1,000 lines'
    );
    expect(
      screen.queryByText(/exceeds the 1,000-line limit/i)
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Copy Code' }));
    expect(writeTextMock).toHaveBeenCalledWith(thousandLines);
    expect(await screen.findByText('Copied!')).toBeInTheDocument();

    // Exceeding 1,000 lines shows validation error
    fireEvent.change(textarea, {
      target: { value: `${thousandLines}\nconst extraLine = 1001;` },
    });
    expect(screen.getByTestId('snippet-line-count')).toHaveTextContent(
      '1,001 / 1,000 lines'
    );
    expect(
      screen.getByText(/Code exceeds the 1,000-line limit/i)
    ).toBeInTheDocument();

    // Clear button removes all content from the text box
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(textarea).toHaveValue('');
    expect(screen.getByTestId('snippet-line-count')).toHaveTextContent(
      '0 / 1,000 lines'
    );
  });
});
