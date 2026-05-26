import React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import './Pagination.css';

/**
 * Modern SaaS-style Pagination Component
 * 
 * Features:
 * - Shows only nearby page numbers
 * - Uses ellipsis (...) for hidden pages
 * - Always shows first and last page
 * - Highlights current page
 * - Accessible buttons
 * - Mobile-friendly
 * 
 * @param {Object} props
 * @param {number} props.currentPage - The active page number (1-indexed)
 * @param {number} props.totalPages - The total number of pages
 * @param {function} props.onPageChange - Callback when a page is clicked
 */
const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  if (!totalPages || totalPages <= 1) return null;

  // Generate pagination array with ellipsis
  const getPageNumbers = () => {
    const delta = 1; // Number of pages to show before and after current
    const range = [];
    const rangeWithDots = [];
    let l;

    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 || 
        i === totalPages || 
        (i >= currentPage - delta && i <= currentPage + delta)
      ) {
        range.push(i);
      }
    }

    for (let i of range) {
      if (l) {
        if (i - l === 2) {
          rangeWithDots.push(l + 1);
        } else if (i - l !== 1) {
          rangeWithDots.push('...');
        }
      }
      rangeWithDots.push(i);
      l = i;
    }

    return rangeWithDots;
  };

  const handlePrev = () => {
    if (currentPage > 1) onPageChange(currentPage - 1);
  };

  const handleNext = () => {
    if (currentPage < totalPages) onPageChange(currentPage + 1);
  };

  return (
    <nav className="smart-pagination" aria-label="Pagination">
      <button 
        className="pagination-btn pagination-nav" 
        onClick={handlePrev} 
        disabled={currentPage === 1}
        aria-label="Page précédente"
      >
        <ChevronLeft size={18} />
      </button>

      <div className="pagination-numbers">
        {getPageNumbers().map((pageNumber, index) => {
          if (pageNumber === '...') {
            return (
              <span key={`ellipsis-${index}`} className="pagination-ellipsis">
                <MoreHorizontal size={16} />
              </span>
            );
          }

          return (
            <button
              key={pageNumber}
              className={`pagination-btn ${currentPage === pageNumber ? 'active' : ''}`}
              onClick={() => onPageChange(pageNumber)}
              aria-label={`Aller à la page ${pageNumber}`}
              aria-current={currentPage === pageNumber ? 'page' : undefined}
            >
              {pageNumber}
            </button>
          );
        })}
      </div>

      <button 
        className="pagination-btn pagination-nav" 
        onClick={handleNext} 
        disabled={currentPage === totalPages}
        aria-label="Page suivante"
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  );
};

export default Pagination;
