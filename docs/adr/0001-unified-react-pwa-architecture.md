# 0001. Unified React PWA Architecture

We chose to build the "Core" application as a unified Progressive Web App using React 18/19, TypeScript, Vite, and Tailwind CSS, backed by Firebase Authentication and Cloud Firestore. 

Previously, the sub-applications existed as disparate technologies: *Liste* (Vite + TypeScript), *Settimana* (Vite + Vanilla JS), and *Money Manager* (Flutter / Flutter Web). Unifying them into a single React TypeScript PWA avoids the heavy rendering overhead and canvas accessibility limitations of Flutter Web on mobile devices, establishes a coherent design system with immediate responsiveness, and provides clean, modular, and easily understandable code.
