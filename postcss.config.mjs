// Tailwind CSS v4 through PostCSS, as Next's CSS guide sets it up. (The @tailwindcss/turbopack
// loader used before served each globals.css change one save late in `next dev`.)
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
