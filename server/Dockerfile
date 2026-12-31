FROM node:22-bookworm-slim
ENV NODE_ENV=production PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    ALLOWED_ORIGINS=https://muffin4lol.github.io MAX_BROWSER_SESSIONS=1 PORT=8787
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npx playwright install --with-deps chromium \
    && useradd --create-home --uid 1001 shiftpay \
    && chmod -R a+rX /ms-playwright
COPY server/ ./
COPY src/pay.js src/revenue.js src/payrollParser.js /app/src/
COPY src/account/model.js /app/src/account/model.js
RUN chown -R shiftpay:shiftpay /app
USER shiftpay
EXPOSE 8787
CMD ["node", "index.js"]
