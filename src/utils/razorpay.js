// Razorpay Checkout, loaded once on demand.
let script
function loadRazorpay() {
  if (!script) {
    script = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://checkout.razorpay.com/v1/checkout.js'
      s.onload = () => resolve(window.Razorpay)
      s.onerror = () => {
        script = null
        reject(new Error('Could not load the payment window'))
      }
      document.head.appendChild(s)
    })
  }
  return script
}

// Opens checkout for an order from the backend's /checkout endpoint.
// Resolves with Razorpay's payment response, resolves null if the buyer
// closes the window, rejects on a failed payment.
export async function payWithRazorpay(order) {
  const Razorpay = await loadRazorpay()
  return new Promise((resolve, reject) => {
    const rzp = new Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      order_id: order.order_id,
      name: order.business_name || 'CloudApp',
      prefill: order.prefill || {},
      description: order.package_name,
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
      theme: { color: '#4f46e5' },
    })
    rzp.on('payment.failed', (resp) => reject(new Error(resp?.error?.description || 'Payment failed. Please try again.')))
    rzp.open()
  })
}
