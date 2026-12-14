const productList = document.querySelector('#product-list');
const productImages = {
  P01: './images/mug.png',
  P02: './images/pouch.png',
  P03: './images/note.png',
};

function createProductCard(product) {
  const article = document.createElement('article');
  article.className = 'product-card';

  const artwork = document.createElement('div');
  artwork.className = 'product-art';

  const image = document.createElement('img');
  image.src = productImages[product.id];
  image.alt = `${product.name} 상품 사진`;
  image.loading = 'lazy';
  artwork.append(image);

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

  details.append(titleGroup, price);
  article.append(artwork, details);
  return article;
}

async function loadProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      throw new Error(`상품 목록을 불러오지 못했습니다. (${response.status})`);
    }

    const products = await response.json();
    productList.replaceChildren(...products.map(createProductCard));
  } catch (error) {
    console.error('상품 목록을 불러오는 중 오류가 발생했습니다.', error);
    const message = document.createElement('p');
    message.className = 'error-message';
    message.textContent = '상품을 불러오지 못했어요. 잠시 후 다시 방문해 주세요.';
    productList.replaceChildren(message);
  }
}

loadProducts();
