import { filterProducts } from './search.js';
import {
  addItem,
  MAX_QTY,
  MIN_QTY,
  removeItem,
  summarize,
} from './cart.js';
import { loadCart, saveCart } from './storage.js';

const productList = document.querySelector('#products');
const message = document.querySelector('#message');
const count = document.querySelector('#count');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const cartList = document.querySelector('#cart');
const summary = document.querySelector('#summary');
const productImages = {
  P01: './images/mug.png',
  P02: './images/pouch.png',
  P03: './images/note.png',
};

function createProductCard(product, onAdd) {
  const card = document.createElement('li');
  card.className = 'product-card';

  const artwork = document.createElement('div');
  artwork.className = 'product-art';

  if (productImages[product.id]) {
    const image = document.createElement('img');
    image.src = productImages[product.id];
    image.alt = `${product.name} 상품 사진`;
    image.loading = 'lazy';
    artwork.append(image);
  }

  const details = document.createElement('div');
  details.className = 'product-details';

  const titleGroup = document.createElement('div');
  const name = document.createElement('h3');
  name.className = 'product-name';
  name.textContent = product.name;

  const id = document.createElement('p');
  id.className = 'product-id';
  id.textContent = product.id;
  titleGroup.append(name, id);

  const price = document.createElement('p');
  price.className = 'product-price';
  price.textContent = `${product.price.toLocaleString('ko-KR')}원`;

  const addButton = document.createElement('button');
  addButton.className = 'product-add-button';
  addButton.type = 'button';
  addButton.textContent = `${product.name} 담기`;
  addButton.addEventListener('click', onAdd);

  details.append(titleGroup, price, addButton);
  card.append(artwork, details);
  return card;
}

async function loadProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      count.textContent = '상품 0개';
      productList.replaceChildren();
      return;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      message.textContent = '상품 데이터 형식이 올바르지 않습니다.';
      count.textContent = '상품 0개';
      productList.replaceChildren();
      return;
    }

    const originalProducts = products.filter(
      (product) => Number.isInteger(product?.price) && product.price >= 0,
    );
    const restoredCart = loadCart(localStorage, originalProducts);
    const state = { cart: restoredCart.cart };

    function renderCart() {
      if (state.cart.length === 0) {
        cartList.replaceChildren();
        summary.textContent = '장바구니가 비어 있습니다.';
        return;
      }

      const cartRows = state.cart.map((cartItem) => {
        const product = originalProducts.find((item) => item.id === cartItem.productId);
        const row = document.createElement('li');
        const details = document.createElement('p');
        details.textContent = `${product.name} - ${product.price.toLocaleString('ko-KR')}원`;

        const quantityId = `cart-quantity-${product.id}`;
        const quantityLabel = document.createElement('label');
        quantityLabel.htmlFor = quantityId;
        quantityLabel.textContent = `${product.name} 수량`;

        const quantityInput = document.createElement('input');
        quantityInput.id = quantityId;
        quantityInput.type = 'number';
        quantityInput.min = String(MIN_QTY);
        quantityInput.max = String(MAX_QTY);
        quantityInput.step = '1';
        quantityInput.value = String(cartItem.quantity);
        quantityInput.addEventListener('change', () => {
          update(() => {
            cartItem.quantity = parseInt(quantityInput.value, 10);
            return state.cart;
          });
        });

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.textContent = `${product.name} 삭제`;
        removeButton.addEventListener('click', () => {
          update(() => removeItem(state.cart, cartItem.productId));
        });

        row.append(details, quantityLabel, quantityInput, removeButton);
        return row;
      });

      cartList.replaceChildren(...cartRows);
      const totals = summarize(state.cart, originalProducts);
      summary.textContent = `소계 ${totals.subtotal.toLocaleString('ko-KR')}원 · 배송비 ${totals.shipping.toLocaleString('ko-KR')}원 · 합계 ${totals.payable.toLocaleString('ko-KR')}원`;
    }

    function update(change) {
      try {
        state.cart = change();
        saveCart(localStorage, state.cart);
      } catch (error) {
        if (!(error instanceof RangeError)) {
          throw error;
        }

        message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
        renderCart();
        return;
      }

      message.textContent = '';
      renderCart();
    }

    function renderProducts(productsToRender) {
      productList.replaceChildren(...productsToRender.map((product) => (
        createProductCard(product, () => {
          update(() => addItem(state.cart, product.id, 1));
        })
      )));
      count.textContent = `상품 ${productsToRender.length}개`;
    }

    function renderSearchResults() {
      const filteredProducts = filterProducts(originalProducts, searchInput.value);
      renderProducts(filteredProducts);

      if (filteredProducts.length === 0) {
        message.textContent = searchInput.value.trim()
          ? '검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.'
          : '등록된 상품이 없습니다.';
        return;
      }

      message.textContent = '';
    }

    searchInput.addEventListener('input', renderSearchResults);
    resetButton.addEventListener('click', () => {
      searchInput.value = '';
      message.textContent = '';
      renderProducts(originalProducts);
    });

    renderCart();

    if (originalProducts.length === 0) {
      message.textContent = restoredCart.warning || '등록된 상품이 없습니다.';
      renderProducts(originalProducts);
      return;
    }

    message.textContent = restoredCart.warning || '';
    renderProducts(originalProducts);
  } catch (error) {
    console.error('상품 목록을 불러오는 중 오류가 발생했습니다.', error);
    message.textContent = '상품 데이터를 불러오지 못했습니다.';
    count.textContent = '상품 0개';
    productList.replaceChildren();
  }
}

loadProducts();
