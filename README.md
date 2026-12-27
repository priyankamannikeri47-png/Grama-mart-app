# Grama Mart - Local Grocery Marketplace

Grama Mart is an online grocery application that connects local customers with multiple general stores through one platform. It helps customers check real-time product availability and pricing in their neighborhood, while empowering shop owners to compete with online platforms.

## Project Structure

```
├── index.html              # Main application entry point (synced with Grama Mart branding)
├── metadata.json           # Applet metadata and capabilities
├── package.json            # Project dependencies (React, Tailwind CSS, Lucide icons, etc.)
├── tsconfig.json           # TypeScript configuration
├── vite.config.ts          # Vite build and development server configuration
├── public/
│   └── assets/
│       └── aistudio/       # Reference design assets (HTML, CSS, JS, prompt docs)
└── src/
    ├── App.tsx             # Main React application component (Grama Mart UI & Portals)
    ├── index.css           # Tailwind CSS styles and custom theme variables
    └── main.tsx            # React application entry point
```

## Features & Modules

1. **Header & Navigation**: Brand logo, location selector, multi-language switcher (English, Kannada, Hindi), notifications, and login.
2. **Customer Portal**: Browse categories, search products, check nearby shops (Belagavi, Bengaluru, Dharwad, Hubballi), view stock status, and add items to cart.
3. **Shopkeeper Portal**: Dedicated portal for shop owners to add products, update prices, and toggle stock availability.
4. **Admin Dashboard**: Marketplace oversight, store approvals, and user administration.
5. **Multi-Language Support**: Instant translation between English, Kannada, and Hindi.

## How to Run the Application

The development server runs automatically on port 3000 in the AI Studio environment. To test the build:

```bash
npm run build
```
