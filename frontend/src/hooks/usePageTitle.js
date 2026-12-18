/**
 * usePageTitle.js
 *
 * Sets document.title on every render where `title` changes.
 * Format: "<title> | IT Workflow"
 * Pass only the page-specific part; the suffix is added automatically.
 *
 * Usage:
 *   usePageTitle('Dashboard');          → "Dashboard | IT Workflow"
 *   usePageTitle('Calendar – Week');    → "Calendar – Week | IT Workflow"
 */
import { useEffect } from 'react';

const APP_NAME = 'IT Workflow';

export default function usePageTitle(title) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME;
    return () => { document.title = prev; };
  }, [title]);
}
