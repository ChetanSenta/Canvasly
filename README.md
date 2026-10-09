
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

# Live Board

A collaborative whiteboard application built with Next.js, inspired by Excalidraw. Draw, design, and collaborate in real-time with an intuitive infinite canvas.

## ✨ Features

### Phase 1: Core Drawing & Interaction ✅ Completed
- **Multiple Shape Tools**: Rectangle, Circle, Line, Arrow, Text, Sticky Notes, Connectors
- **Inline Text Editing**: Double-click text or sticky notes to edit directly
- **Multi-Select**: Drag to select multiple shapes with selection box
- **Copy/Paste/Duplicate**: Full clipboard support (Ctrl+C/V/D)
- **Arrow Tool**: Customizable arrow heads (start/end)
- **Layer Management**: Bring to front/back, forward/backward (Ctrl+]/[)
- **Context Menu**: Right-click for quick operations
- **Comprehensive Keyboard Shortcuts**

### Phase 2: Data Persistence & File Management ✅ Completed
- **Auto-Save**: Automatic saving to localStorage every 5 seconds
- **Crash Recovery**: Restore work after unexpected closure
- **Export to PNG/SVG**: High-quality image and vector export
- **Save/Load JSON**: Save canvas as `.liveboard` files
- **File Menu**: Easy access to all file operations

### Canvas Features
- **Infinite Canvas**: Pan and zoom freely (10%-500%)
- **Shape Properties**: Control position, size, rotation, colors
- **Real-time Preview**: See shapes while drawing
- **Smart Connectors**: Connect shapes with edge detection
- **Transform Controls**: Visual resize and rotate handles

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
