import React, { useRef, useState } from 'react';
import { ACCEPT_ATTRIBUTE, SUPPORTED_FORMAT_PILLS } from '../utils/fileUtils';

/**
 * Interactive drag-and-drop area with a prominent "Choose Files" button
 * that opens the native system file picker for multi-file selection.
 */
export default function DropZone({ onFilesSelected }) {
  const fileInputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleInputChange = (event) => {
    // Snapshot the live FileList into a plain array before clearing input.value.
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (selected.length > 0) {
      onFilesSelected(selected);
    }
  };

  const handleDragEnter = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    const droppedFiles = Array.from(event.dataTransfer?.files || []);
    if (droppedFiles.length > 0) {
      onFilesSelected(droppedFiles);
    }
  };

  return (
    <section
      className={`dropzone ${isDragging ? 'dropzone--active' : ''}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label="File upload dropzone"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUTE}
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Select files from device"
      />

      <div className="dropzone__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4" />
          <path d="M7.5 8.5L12 4l4.5 4.5" />
          <path d="M20 16.5a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5" />
        </svg>
      </div>

      <p className="dropzone__title">
        {isDragging ? 'Drop your files here' : 'Drag and drop files here'}
      </p>
      <p className="dropzone__subtitle">or browse directly from your computer</p>

      <button
        type="button"
        className="btn btn--primary"
        onClick={openFilePicker}
      >
        Choose Files
      </button>

      <div className="format-list" aria-label="Supported file formats">
        {SUPPORTED_FORMAT_PILLS.map((format) => (
          <span key={format} className="format-pill">
            {format}
          </span>
        ))}
      </div>
    </section>
  );
}
