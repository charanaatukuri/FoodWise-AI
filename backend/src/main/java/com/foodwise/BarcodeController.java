package com.foodwise;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
final class BarcodeController {
    private static final Pattern CODE = Pattern.compile("[0-9]{8}|[0-9]{12,13}");
    private final FastApiClient client;

    BarcodeController(FastApiClient client) {
        this.client = client;
    }

    @Operation(summary = "Find a packaged product on Open Food Facts by its EAN-13, EAN-8 or UPC-A barcode")
    @GetMapping("/api/food/barcode/{code}")
    ApiContract.Envelope<ApiContract.Product> find(@PathVariable("code") String code, HttpServletRequest request) {
        if (!CODE.matcher(code).matches()) throw FastApiClient.invalidBarcode();
        var context = RequestContext.from(request);
        return new ApiContract.Envelope<>(context.requestId(), context.locale(), List.of(),
            client.product(context, code));
    }
}
