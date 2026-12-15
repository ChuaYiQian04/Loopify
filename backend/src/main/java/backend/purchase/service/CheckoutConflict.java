package backend.purchase.service;

public class CheckoutConflict extends RuntimeException {
    public CheckoutConflict(long listing) {
        super("Listing " + listing + " has changed or is unavailable. Review your cart.");
    }
}
