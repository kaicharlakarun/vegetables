/* =========================================================
   BILL TEMPLATE, PREVIEW, PRINT & PDF GENERATION MODULE
   Design System B: Traditional Paper Bill (Reference Match)
   ========================================================= */

(function (global) {
  'use strict';

  const VBS = (global.VBS = global.VBS || {});
  const ROWS_PER_PAGE = 15;
  const BOS_ROWS_PER_PAGE = 18;

  let activePreviewBill = null;
  let onPreviewCloseCallback = null;

  function resolveStampSrc(settings) {
    if (settings && settings.showStamp === false) return '';
    return (VBS.DefaultAssets && VBS.DefaultAssets.stampDataUrl) || 'assets/images/stamp.png';
  }

  function resolveSignatureSrc(settings) {
    if (settings && settings.showSignature === false) return '';
    return (VBS.DefaultAssets && VBS.DefaultAssets.signatureDataUrl) || 'assets/images/signature.png';
  }

  function buildStampAndSignatureHtml(settings, mode) {
    const Calc = VBS.Calculations;
    const stampSrc = resolveStampSrc(settings);
    const sigSrc = resolveSignatureSrc(settings);
    if (!stampSrc && !sigSrc) return '';

    if (mode === 'telugu') {
      return (
        '<div class="bill-sign-media">' +
          (stampSrc ? '<img src="' + Calc.escapeHtml(stampSrc) + '" alt="Company Stamp" class="bill-stamp-img">' : '') +
          (sigSrc ? '<img src="' + Calc.escapeHtml(sigSrc) + '" alt="Authorised Signature" class="bill-sig-img">' : '') +
        '</div>'
      );
    }

    return (
      '<div class="bos-sign-media">' +
        (stampSrc ? '<img src="' + Calc.escapeHtml(stampSrc) + '" alt="Company Stamp" class="bos-stamp-img">' : '') +
        (sigSrc ? '<img src="' + Calc.escapeHtml(sigSrc) + '" alt="Authorised Signature" class="bos-sig-img">' : '') +
      '</div>'
    );
  }

  function formatRowSl(num) {
    return String(num).padStart(2, '0') + '.';
  }

  function buildItemRowHtml(item, rowNumber) {
    const Calc = VBS.Calculations;
    const slText = formatRowSl(rowNumber);

    if (!item) {
      return (
        '<tr>' +
          '<td class="bill-cell-sl">' + slText + '</td>' +
          '<td class="bill-cell-particulars">&nbsp;</td>' +
          '<td class="bill-cell-qty">&nbsp;</td>' +
          '<td class="bill-cell-rate">&nbsp;</td>' +
          '<td class="bill-cell-amount">&nbsp;</td>' +
        '</tr>'
      );
    }

    const name = Calc.escapeHtml(item.name || '');
    const amountStr = Calc.formatPaise(Calc.calculateItemAmountPaise(item));
    let qtyHtml = '—';
    let rateHtml = '—';
    let rateClass = 'bill-cell-rate is-dash';

    if (item.type === 'kg') {
      qtyHtml = Calc.formatQtyNumber(item.kg) + ' KG';
      rateHtml = Calc.formatRate(item.rate);
      rateClass = 'bill-cell-rate';
    } else if (item.type === 'quantity') {
      const unitStr = item.unit ? ' ' + Calc.escapeHtml(item.unit) : '';
      qtyHtml = Calc.formatQtyNumber(item.quantity) + unitStr;
      rateHtml = Calc.formatRate(item.rate);
      rateClass = 'bill-cell-rate';
    }

    return (
      '<tr>' +
        '<td class="bill-cell-sl">' + slText + '</td>' +
        '<td class="bill-cell-particulars">' + name + '</td>' +
        '<td class="bill-cell-qty">' + qtyHtml + '</td>' +
        '<td class="' + rateClass + '">' + rateHtml + '</td>' +
        '<td class="bill-cell-amount">' + amountStr + '</td>' +
      '</tr>'
    );
  }

  function buildBillSheetHtml(bill, settings, customerObj, pageItems, startIndex, pageIndex, totalPages) {
    const Calc = VBS.Calculations;
    const h = settings.headings;
    const isFirstPage = pageIndex === 0;
    const isLastPage = pageIndex === totalPages - 1;
    const expenses = Array.isArray(bill.expenses) ? bill.expenses : [];
    const grandTotalPaise = Calc.calculateGrandTotalPaise(bill.items || [], expenses);
    const grandTotalFormatted = Calc.formatPaise(grandTotalPaise);

    const dateFormatted = Calc.formatDateDisplay(bill.date, true) || '____ / ____ / ______';
    const billNoText = Calc.escapeHtml(bill.billNumber || '');
    const draftTag = bill.status === 'draft' ? ' (DRAFT)' : '';
    const pageTag = totalPages > 1 ? ' (' + (pageIndex + 1) + '/' + totalPages + ')' : '';

    // Business header lines (only rendered if present in Settings — never invented)
    const logoHtml = settings.logoDataUrl
      ? '<img src="' + Calc.escapeHtml(settings.logoDataUrl) + '" alt="Business Logo" class="bill-logo-img">'
      : '';

    const businessNameHtml = settings.businessName
      ? '<h1 class="bill-business-name">' + Calc.escapeHtml(settings.businessName) + '</h1>'
      : '';

    const proprietorParts = [];
    if (settings.proprietor && settings.proprietor.trim()) {
      proprietorParts.push(Calc.escapeHtml(settings.proprietor.trim()));
    }
    if (settings.phone && settings.phone.trim()) {
      const phoneLabel = settings.defaultLanguage === 'english' ? 'Cell : ' : 'సెల్ : ';
      proprietorParts.push(phoneLabel + Calc.escapeHtml(settings.phone.trim()));
    }
    const proprietorLineHtml = proprietorParts.length
      ? '<p class="bill-proprietor-line">' + proprietorParts.join(' &nbsp; ') + '</p>'
      : '';

    const addressLineHtml = settings.address && settings.address.trim()
      ? '<p class="bill-address-line">' + Calc.escapeHtml(settings.address.trim()) + '</p>'
      : '';

    // Customer details lines
    const customerName = Calc.escapeHtml(bill.customerName || '');
    const secondLineParts = [];
    if (customerObj) {
      if (customerObj.address && customerObj.address.trim()) {
        secondLineParts.push(Calc.escapeHtml(customerObj.address.trim()));
      }
      if (customerObj.phone && customerObj.phone.trim()) {
        secondLineParts.push('Ph: ' + Calc.escapeHtml(customerObj.phone.trim()));
      }
    }
    const secondLineText = secondLineParts.join(' | ');

    // Header amount cell with optional రూ॥  పై॥ sub-header
    const amountHeaderHtml = settings.showRupeesPaise
      ? (
        '<th class="bill-col-amount bill-amount-th">' +
          '<div class="bill-amount-th-title">' + Calc.escapeHtml(h.amount) + '</div>' +
          '<div class="bill-amount-th-sub"><span>రూ॥</span><span>పై॥</span></div>' +
        '</th>'
      )
      : '<th class="bill-col-amount">' + Calc.escapeHtml(h.amount) + '</th>';

    // Rows on this page
    const minRows = settings.padMinimum15Rows ? ROWS_PER_PAGE : Math.max(1, pageItems.length);
    const totalRowsOnSheet = Math.max(pageItems.length, minRows);
    let rowsHtml = '';
    for (let i = 0; i < totalRowsOnSheet; i += 1) {
      const item = i < pageItems.length ? pageItems[i] : null;
      rowsHtml += buildItemRowHtml(item, startIndex + i + 1);
    }

    // Bottom Expense Rows & Total Row (or Continued note on intermediate pages)
    let expenseRowsHtml = '';
    if (isLastPage && expenses.length > 0) {
      expenses.forEach(function (exp) {
        const expPaise = Calc.toFixedInt(exp.amount, 2);
        const expAmtStr = expPaise !== null ? Calc.formatPaise(expPaise) : '₹0';
        expenseRowsHtml += (
          '<tr>' +
            '<td class="bill-cell-sl">&nbsp;</td>' +
            '<td class="bill-cell-particulars" colspan="3" style="text-align:right; font-weight:600;">' + Calc.escapeHtml(exp.name || 'Other Expense') + '</td>' +
            '<td class="bill-cell-amount">' + expAmtStr + '</td>' +
          '</tr>'
        );
      });
    }

    let bottomRowHtml = '';
    if (isLastPage) {
      bottomRowHtml = expenseRowsHtml + (
        '<tr class="bill-total-row">' +
          '<td>&nbsp;</td>' +
          '<td>&nbsp;</td>' +
          '<td>&nbsp;</td>' +
          '<td class="bill-total-label-cell">' + Calc.escapeHtml(h.totalLabel) + '</td>' +
          '<td class="bill-total-value-cell">' + grandTotalFormatted + '</td>' +
        '</tr>'
      );
    } else {
      const contText = settings.defaultLanguage === 'english' ? 'Continued...' : 'తదుపరి పేజీలో...';
      bottomRowHtml = (
        '<tr class="bill-total-row">' +
          '<td>&nbsp;</td>' +
          '<td colspan="4" class="bill-continued-note">' + contText + ' (' + (pageIndex + 1) + '/' + totalPages + ')</td>' +
        '</tr>'
      );
    }

    const wordsHtml = isLastPage && settings.showAmountInWords
      ? '<div class="bill-words-area">' + Calc.escapeHtml(Calc.amountToWordsINR(grandTotalPaise)) + '</div>'
      : '<div class="bill-words-area">&nbsp;</div>';

    const revisionFootHtml = isLastPage && bill.status === 'revised' && bill.revisionCount > 0
      ? '<div class="bill-revision-foot">Revised Copy (v' + (bill.revisionCount + 1) + ')</div>'
      : '';

    const fullHeaderHtml = isFirstPage
      ? (
        '<div class="bill-business-header">' +
          '<div class="bill-business-top-row">' +
            logoHtml +
            '<div>' + businessNameHtml + '</div>' +
          '</div>' +
          proprietorLineHtml +
          addressLineHtml +
        '</div>' +
        '<div class="bill-customer-block">' +
          '<div class="bill-sri-row">' +
            '<span class="bill-sri-prefix">' + Calc.escapeHtml(h.sriLabel) + '</span>' +
            '<div class="bill-dotted-line">' + customerName + '</div>' +
          '</div>' +
          '<div class="bill-dotted-line-full">' + (secondLineText || '&nbsp;') + '</div>' +
        '</div>'
      )
      : (
        '<div class="bill-customer-block" style="margin-bottom: 2.5mm;">' +
          '<div class="bill-sri-row">' +
            '<span class="bill-sri-prefix">' + Calc.escapeHtml(h.sriLabel) + '</span>' +
            '<div class="bill-dotted-line">' + customerName + ' (Contd.)</div>' +
          '</div>' +
        '</div>'
      );

    return (
      '<article class="bill-sheet">' +
        '<div class="bill-frame-outer">' +
          '<div class="bill-frame-inner">' +
            '<div class="bill-top-meta">' +
              '<div class="bill-top-no">' + billNoText + draftTag + pageTag + '</div>' +
              '<div class="bill-top-title">' + Calc.escapeHtml(settings.defaultBillTitle) + '</div>' +
              '<div class="bill-top-date">' +
                Calc.escapeHtml(h.dateLabel) +
                '<span class="bill-date-dots">' + dateFormatted + '</span>' +
              '</div>' +
            '</div>' +
            fullHeaderHtml +
            '<div class="bill-table-wrap">' +
              '<table class="bill-paper-table">' +
                '<thead>' +
                  '<tr>' +
                    '<th class="bill-col-sl">' + Calc.escapeHtml(h.slNo) + '</th>' +
                    '<th class="bill-col-particulars">' + Calc.escapeHtml(h.particulars) + '</th>' +
                    '<th class="bill-col-qty">' + Calc.escapeHtml(h.qty) + '</th>' +
                    '<th class="bill-col-rate">' + Calc.escapeHtml(h.rate) + '</th>' +
                    amountHeaderHtml +
                  '</tr>' +
                '</thead>' +
                '<tbody>' +
                  rowsHtml +
                  bottomRowHtml +
                '</tbody>' +
              '</table>' +
            '</div>' +
            '<div class="bill-footer-area">' +
              wordsHtml +
              '<div class="bill-signature-area">' +
                buildStampAndSignatureHtml(settings, 'telugu') +
                '<div>' + Calc.escapeHtml(h.signatureLabel) + '</div>' +
              '</div>' +
            '</div>' +
            revisionFootHtml +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  /**
   * Build Tally-style "Bill of Supply" page matching reference PDFs 8-3.pdf & 9-2.pdf.
   */
  function buildBosItemRowHtml(item, rowNumber) {
    const Calc = VBS.Calculations;
    const name = Calc.escapeHtml(item.name || '');
    const hsn = Calc.escapeHtml(item.hsn || '');
    const amountPaise = Calc.calculateItemAmountPaise(item);
    const amountStr = Calc.formatPaise(amountPaise, { noSymbol: true, alwaysDecimals: true });

    let qtyHtml = '—';
    let rateHtml = '—';
    let perHtml = '—';

    if (item.type === 'kg') {
      qtyHtml = Calc.formatFixedKg(item.kg) + ' kg';
      const ratePaise = Calc.toFixedInt(item.rate, 2);
      rateHtml = ratePaise !== null ? Calc.formatPaise(ratePaise, { noSymbol: true, alwaysDecimals: true }) : '0.00';
      perHtml = 'kg';
    } else if (item.type === 'quantity') {
      const unitStr = item.unit ? Calc.escapeHtml(item.unit) : 'No';
      qtyHtml = Calc.formatQtyNumber(item.quantity) + ' ' + unitStr;
      const ratePaise = Calc.toFixedInt(item.rate, 2);
      rateHtml = ratePaise !== null ? Calc.formatPaise(ratePaise, { noSymbol: true, alwaysDecimals: true }) : '0.00';
      perHtml = unitStr;
    }

    return (
      '<tr class="bos-item-row">' +
        '<td class="bos-cell-sl">' + rowNumber + '</td>' +
        '<td class="bos-cell-desc">' + name + '</td>' +
        '<td class="bos-cell-hsn">' + hsn + '</td>' +
        '<td class="bos-cell-mrp"></td>' +
        '<td class="bos-cell-qty">' + qtyHtml + '</td>' +
        '<td class="bos-cell-rate">' + rateHtml + '</td>' +
        '<td class="bos-cell-per">' + perHtml + '</td>' +
        '<td class="bos-cell-amt">' + amountStr + '</td>' +
      '</tr>'
    );
  }

  function buildBillOfSupplySheetHtml(bill, settings, customerObj, pageItems, startIndex, pageIndex, totalPages) {
    const Calc = VBS.Calculations;
    const isFirstPage = pageIndex === 0;
    const isLastPage = pageIndex === totalPages - 1;
    const meta = bill.meta || {};
    const expenses = Array.isArray(bill.expenses) ? bill.expenses : [];

    const grandTotalPaise = Calc.calculateGrandTotalPaise(bill.items || [], expenses);
    const grandTotalDecimals = Calc.formatPaise(grandTotalPaise, { noSymbol: true, alwaysDecimals: true });
    const grandTotalWithSymbol = '₹ ' + grandTotalDecimals;

    const totalKgMilli = Calc.calculateTotalKgMilli(bill.items || []);
    const totalKgStr = totalKgMilli > 0 ? Calc.formatFixedKg(totalKgMilli / 1000) + ' kg' : '';

    const docTitle = Calc.escapeHtml(settings.billOfSupplyTitle || 'Bill of Supply');
    const billNoText = Calc.escapeHtml(bill.billNumber || '') +
      (bill.status === 'draft' ? ' (DRAFT)' : '') +
      (totalPages > 1 ? ' (' + (pageIndex + 1) + '/' + totalPages + ')' : '');
    const datedText = Calc.escapeHtml(Calc.formatDateShortMonth(bill.date) || '');

    const businessName = Calc.escapeHtml(settings.businessName || '');
    const sellerSubParts = [];
    if (settings.proprietor && settings.proprietor.trim()) sellerSubParts.push(Calc.escapeHtml(settings.proprietor.trim()));
    if (settings.address && settings.address.trim()) sellerSubParts.push(Calc.escapeHtml(settings.address.trim()));
    if (settings.phone && settings.phone.trim()) sellerSubParts.push('Ph: ' + Calc.escapeHtml(settings.phone.trim()));
    const sellerSubHtml = sellerSubParts.length
      ? '<div class="bos-seller-sub">' + sellerSubParts.join(' &bull; ') + '</div>'
      : '';
    const sellerLogoHtml = settings.logoDataUrl
      ? '<img src="' + Calc.escapeHtml(settings.logoDataUrl) + '" alt="Logo" class="bos-seller-logo">'
      : '';

    const custName = Calc.escapeHtml(bill.customerName || '');
    const custAddressHtml = customerObj && customerObj.address && customerObj.address.trim()
      ? '<div class="bos-party-line">' + Calc.escapeHtml(customerObj.address.trim()) + '</div>'
      : '';
    const custGstin = Calc.escapeHtml((customerObj && customerObj.gstin && customerObj.gstin.trim()) || 'CONSUMER');
    const stateName = Calc.escapeHtml(settings.stateName || 'Andhra Pradesh');
    const stateCode = Calc.escapeHtml(settings.stateCode || '37');
    const stateDisplay = stateCode ? stateName + ', Code : ' + stateCode : stateName;
    const placeOfSupply = Calc.escapeHtml(settings.placeOfSupply || stateName);

    const headerHtml = isFirstPage
      ? (
        '<div class="bos-header-grid">' +
          '<div class="bos-left-col">' +
            '<div class="bos-seller-box">' +
              '<div class="bos-seller-top">' +
                sellerLogoHtml +
                '<div class="bos-seller-name">' + businessName + '</div>' +
              '</div>' +
              sellerSubHtml +
            '</div>' +
            '<div class="bos-party-box">' +
              '<div class="bos-party-label">Consignee (Ship to)</div>' +
              '<div class="bos-party-name">' + custName + '</div>' +
              custAddressHtml +
              '<div class="bos-party-kv"><span class="bos-party-k">GSTIN/UIN</span><span class="bos-party-v">: ' + custGstin + '</span></div>' +
              '<div class="bos-party-kv"><span class="bos-party-k">State Name</span><span class="bos-party-v">: ' + stateDisplay + '</span></div>' +
            '</div>' +
            '<div class="bos-party-box bos-buyer-box">' +
              '<div class="bos-party-label">Buyer (Bill to)</div>' +
              '<div class="bos-party-name">' + custName + '</div>' +
              custAddressHtml +
              '<div class="bos-party-kv"><span class="bos-party-k">State Name</span><span class="bos-party-v">: ' + stateDisplay + '</span></div>' +
              '<div class="bos-party-kv"><span class="bos-party-k">Place of Supply</span><span class="bos-party-v">: ' + placeOfSupply + '</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="bos-right-col">' +
            '<div class="bos-meta-row">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Invoice No.</div><div class="bos-meta-val is-bold">' + billNoText + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Dated</div><div class="bos-meta-val is-bold">' + datedText + '</div></div>' +
            '</div>' +
            '<div class="bos-meta-row">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Delivery Note</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.deliveryNote || '') + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Mode/Terms of Payment</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.paymentTerms || '') + '</div></div>' +
            '</div>' +
            '<div class="bos-meta-row">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Reference No. &amp; Date.</div><div class="bos-meta-val is-bold">' + Calc.escapeHtml(meta.referenceNo || '') + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Other References</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.otherReferences || '') + '</div></div>' +
            '</div>' +
            '<div class="bos-meta-row">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Buyer\'s Order No.</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.buyerOrderNo || '') + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Dated</div><div class="bos-meta-val"></div></div>' +
            '</div>' +
            '<div class="bos-meta-row">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Dispatch Doc No.</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.dispatchDocNo || '') + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Delivery Note Date</div><div class="bos-meta-val"></div></div>' +
            '</div>' +
            '<div class="bos-meta-row">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Dispatched through</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.dispatchedThrough || '') + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Destination</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.destination || '') + '</div></div>' +
            '</div>' +
            '<div class="bos-terms-cell"><div class="bos-meta-label">Terms of Delivery</div><div class="bos-meta-val">' + Calc.escapeHtml(meta.termsOfDelivery || '') + '</div></div>' +
          '</div>' +
        '</div>'
      )
      : (
        '<div class="bos-header-grid">' +
          '<div class="bos-left-col" style="padding: 1.5mm 2mm;">' +
            '<div class="bos-party-label">Buyer (Bill to)</div>' +
            '<div class="bos-party-name">' + custName + ' (Contd.)</div>' +
          '</div>' +
          '<div class="bos-right-col">' +
            '<div class="bos-meta-row" style="border-bottom: none;">' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Invoice No.</div><div class="bos-meta-val is-bold">' + billNoText + '</div></div>' +
              '<div class="bos-meta-cell"><div class="bos-meta-label">Dated</div><div class="bos-meta-val is-bold">' + datedText + '</div></div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );

    let itemRowsHtml = '';
    for (let i = 0; i < pageItems.length; i += 1) {
      itemRowsHtml += buildBosItemRowHtml(pageItems[i], startIndex + i + 1);
    }

    let bosExpenseRowsHtml = '';
    if (isLastPage && expenses.length > 0) {
      expenses.forEach(function (exp) {
        const expPaise = Calc.toFixedInt(exp.amount, 2);
        const expAmtStr = Calc.formatPaise(expPaise !== null ? expPaise : 0, { noSymbol: true, alwaysDecimals: true });
        bosExpenseRowsHtml += (
          '<tr class="bos-item-row">' +
            '<td class="bos-cell-sl"></td>' +
            '<td class="bos-cell-desc" style="font-style: italic;">' + Calc.escapeHtml(exp.name || 'Other Expense') + '</td>' +
            '<td></td>' +
            '<td></td>' +
            '<td></td>' +
            '<td></td>' +
            '<td></td>' +
            '<td class="bos-cell-amt">' + expAmtStr + '</td>' +
          '</tr>'
        );
      });
    }

    const expRowCount = isLastPage ? expenses.length : 0;
    const baseTableSpaceMm = isFirstPage ? 105 : 160;
    const spacerHeightMm = Math.max(8, Math.round((baseTableSpaceMm - (pageItems.length + expRowCount) * 5.6) * 10) / 10);
    const spacerRowHtml =
      '<tr class="bos-spacer-row">' +
        '<td style="height: ' + spacerHeightMm + 'mm;"></td>' +
        '<td></td><td></td><td></td><td></td><td></td><td></td><td></td>' +
      '</tr>';

    const totalRowHtml = isLastPage
      ? (
        '<tr class="bos-total-row">' +
          '<td></td>' +
          '<td class="bos-total-label">Total</td>' +
          '<td></td>' +
          '<td></td>' +
          '<td class="bos-cell-qty">' + totalKgStr + '</td>' +
          '<td></td>' +
          '<td></td>' +
          '<td class="bos-cell-amt">' + grandTotalWithSymbol + '</td>' +
        '</tr>'
      )
      : (
        '<tr class="bos-total-row">' +
          '<td></td>' +
          '<td colspan="7" style="text-align: right; font-style: italic;">Continued on page ' + (pageIndex + 2) + '...</td>' +
        '</tr>'
      );

    const lowerSectionsHtml = isLastPage
      ? (
        '<div class="bos-words-box">' +
          '<div class="bos-words-head">' +
            '<span>Amount Chargeable (in words)</span>' +
            '<i>E. &amp; O.E</i>' +
          '</div>' +
          '<div class="bos-words-val">' + Calc.escapeHtml(Calc.amountToWordsINR(grandTotalPaise, 'INR')) + '</div>' +
        '</div>' +
        '<table class="bos-tax-table">' +
          '<tr>' +
            '<td colspan="7"></td>' +
            '<td class="bos-tax-val-col">Taxable<br>Value</td>' +
          '</tr>' +
          '<tr>' +
            '<td colspan="7"></td>' +
            '<td class="bos-tax-val-col">' + grandTotalDecimals + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td colspan="7" style="text-align: right; font-weight: 700; padding-right: 2mm;">Total:</td>' +
            '<td class="bos-tax-val-col" style="font-weight: 700;">' + grandTotalDecimals + '</td>' +
          '</tr>' +
        '</table>' +
        '<div class="bos-bottom-grid">' +
          '<div class="bos-decl-col">' +
            '<div class="bos-decl-kv"><span class="bos-decl-k">Tax Amount (in words) :</span><span class="bos-decl-v">NIL</span></div>' +
            (settings.companyGstin && settings.companyGstin.trim()
              ? '<div class="bos-decl-kv"><span class="bos-decl-k">Company\'s GSTIN/UIN :</span><span class="bos-decl-v">' + Calc.escapeHtml(settings.companyGstin.trim()) + '</span></div>'
              : '') +
            '<div class="bos-decl-title">Declaration</div>' +
            '<div>' + Calc.escapeHtml(settings.declarationText || 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.') + '</div>' +
            (bill.status === 'revised' && bill.revisionCount > 0
              ? '<div style="margin-top: 1mm; font-size: 7.5pt;">Revised Copy (v' + (bill.revisionCount + 1) + ')</div>'
              : '') +
          '</div>' +
          '<div class="bos-sign-col">' +
            '<div class="bos-sign-box">' +
              '<div class="bos-sign-for">' + (businessName ? 'for ' + businessName : '') + '</div>' +
              buildStampAndSignatureHtml(settings, 'bos') +
              '<div class="bos-sign-label">Authorised Signatory</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      )
      : '';

    const footerNoteHtml = isLastPage && settings.footerNote !== ''
      ? '<div class="bos-computer-note">' + Calc.escapeHtml(settings.footerNote || 'This is a Computer Generated Invoice') + '</div>'
      : '';

    return (
      '<article class="bill-sheet bos-sheet">' +
        '<div class="bos-doc-title">' + docTitle + '</div>' +
        '<div class="bos-outer-box">' +
          headerHtml +
          '<table class="bos-items-table">' +
            '<thead>' +
              '<tr>' +
                '<th class="bos-col-sl">Sl<br>No.</th>' +
                '<th class="bos-col-desc">Description of Goods</th>' +
                '<th class="bos-col-hsn">HSN/SAC</th>' +
                '<th class="bos-col-mrp">MRP/<br>Marginal</th>' +
                '<th class="bos-col-qty">Quantity</th>' +
                '<th class="bos-col-rate">Rate</th>' +
                '<th class="bos-col-per">per</th>' +
                '<th class="bos-col-amt">Amount</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              itemRowsHtml +
              spacerRowHtml +
              bosExpenseRowsHtml +
              totalRowHtml +
            '</tbody>' +
          '</table>' +
          lowerSectionsHtml +
        '</div>' +
        footerNoteHtml +
      '</article>'
    );
  }

  /**
   * Render complete bill HTML (1 or more A4 pages) into a target element.
   */
  function renderBillInto(containerEl, bill, settingsOverride) {
    if (!containerEl || !bill) return;
    const settings = settingsOverride || VBS.Storage.getSettings();
    const customers = VBS.Storage.getCustomers();
    const customerObj = customers.find(function (c) { return c.id === bill.customerId; }) || null;
    const items = Array.isArray(bill.items) ? bill.items : [];
    const useTeluguPad = settings.billFormat === 'telugu_cash_bill';
    const perPage = useTeluguPad ? ROWS_PER_PAGE : BOS_ROWS_PER_PAGE;

    const pages = [];
    if (items.length === 0) {
      pages.push([]);
    } else {
      for (let i = 0; i < items.length; i += perPage) {
        pages.push(items.slice(i, i + perPage));
      }
    }

    let html = '';
    for (let p = 0; p < pages.length; p += 1) {
      if (useTeluguPad) {
        html += buildBillSheetHtml(bill, settings, customerObj, pages[p], p * perPage, p, pages.length);
      } else {
        html += buildBillOfSupplySheetHtml(bill, settings, customerObj, pages[p], p * perPage, p, pages.length);
      }
    }

    containerEl.innerHTML = html;
  }

  function updatePreviewScale() {
    const scaler = document.getElementById('bill-preview-scaler');
    const target = document.getElementById('bill-render-target');
    const stage = document.getElementById('print-stage');
    if (!scaler || !target || !stage || stage.classList.contains('d-none')) return;

    scaler.style.transform = '';
    scaler.style.width = '';
    scaler.style.height = '';

    const viewportW = global.innerWidth || 0;
    const sheetW = target.scrollWidth || 0;
    const sheetH = target.scrollHeight || 0;
    if (viewportW > 0 && sheetW > 0 && viewportW < sheetW + 24) {
      const scale = Math.max(0.35, (viewportW - 20) / sheetW);
      scaler.style.transform = 'scale(' + scale.toFixed(4) + ')';
      scaler.style.width = Math.round(sheetW * scale) + 'px';
      scaler.style.height = Math.round(sheetH * scale) + 'px';
    }
  }

  /**
   * Open the dedicated Preview / Print stage.
   */
  function openPreview(bill, options) {
    const opts = options || {};
    activePreviewBill = bill;
    onPreviewCloseCallback = typeof opts.onClose === 'function' ? opts.onClose : null;

    const stage = document.getElementById('print-stage');
    const target = document.getElementById('bill-render-target');
    const badge = document.getElementById('preview-bill-badge');
    const backLabel = document.getElementById('preview-back-label');

    renderBillInto(target, bill);

    if (badge) {
      const Calc = VBS.Calculations;
      const totalStr = Calc.formatPaise(Calc.calculateGrandTotalPaise(bill.items || [], bill.expenses || []));
      badge.textContent = (bill.billNumber || 'Bill') + ' • ' + totalStr;
    }
    if (backLabel) {
      backLabel.textContent = opts.backLabel || 'Back to Editing';
    }

    stage.classList.remove('d-none');
    stage.setAttribute('aria-hidden', 'false');
    stage.scrollTop = 0;

    if (typeof global.requestAnimationFrame === 'function') {
      global.requestAnimationFrame(updatePreviewScale);
    } else {
      updatePreviewScale();
    }

    if (opts.autoPrint) {
      setTimeout(function () {
        printCurrentBill();
      }, 150);
    }
  }

  function closePreview() {
    const stage = document.getElementById('print-stage');
    stage.classList.add('d-none');
    stage.setAttribute('aria-hidden', 'true');
    activePreviewBill = null;
    if (onPreviewCloseCallback) {
      const cb = onPreviewCloseCallback;
      onPreviewCloseCallback = null;
      cb();
    }
  }

  /**
   * Trigger native A4 browser print.
   */
  function printCurrentBill() {
    if (!activePreviewBill) return;
    const prevTitle = document.title;
    const billNo = (activePreviewBill.billNumber || 'Bill').replace(/[^\w\-]+/g, '_');
    const cust = (activePreviewBill.customerName || 'Customer').replace(/[^\w\u0C00-\u0C7F\-]+/g, '_').slice(0, 30);
    document.title = billNo + '_' + cust;

    global.print();

    setTimeout(function () {
      document.title = prevTitle;
    }, 500);
  }

  function getPdfFilename(bill) {
    const safeNo = (bill.billNumber || 'Bill').replace(/[^\w\-]+/g, '_');
    const safeCust = (bill.customerName || 'Customer')
      .replace(/[^\w\-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24);
    return safeCust ? safeNo + '_' + safeCust + '.pdf' : safeNo + '.pdf';
  }

  function canGeneratePdf() {
    return typeof global.html2canvas === 'function' &&
      global.jspdf &&
      typeof global.jspdf.jsPDF === 'function';
  }

  function setPdfActionState(button, busy, label) {
    if (!button) return function () {};
    const originalHtml = button.innerHTML;
    const originalLabel = button.getAttribute('aria-label');

    if (busy) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.setAttribute('aria-label', label);
      button.innerHTML = '<span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span><span>' + label + '</span>';
    }

    return function () {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.innerHTML = originalHtml;
      if (originalLabel === null) button.removeAttribute('aria-label');
      else button.setAttribute('aria-label', originalLabel);
    };
  }

  /** Generate the exact A4 PDF used by the Download PDF action. */
  async function createBillPdf(bill) {
    const offscreenHost = document.createElement('div');
    offscreenHost.style.position = 'fixed';
    offscreenHost.style.left = '-9999px';
    offscreenHost.style.top = '0';
    offscreenHost.style.width = '190mm';
    offscreenHost.style.background = '#ffffff';
    offscreenHost.style.zIndex = '-1';
    document.body.appendChild(offscreenHost);

    try {
      renderBillInto(offscreenHost, bill);
      const sheets = offscreenHost.querySelectorAll('.bill-sheet');

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const JsPDFCtor = global.jspdf.jsPDF;
      const pdf = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      for (let i = 0; i < sheets.length; i += 1) {
        const sheet = sheets[i];
        sheet.style.boxShadow = 'none';
        sheet.style.padding = '0';

        const canvas = await global.html2canvas(sheet, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false
        });
        const pageW = 190;
        const pageH = Math.min(277, (canvas.height * pageW) / canvas.width);

        if (i > 0) pdf.addPage('a4', 'portrait');
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 10, 10, pageW, pageH, undefined, 'FAST');
      }

      return { pdf: pdf, filename: getPdfFilename(bill) };
    } finally {
      if (offscreenHost.parentNode) offscreenHost.parentNode.removeChild(offscreenHost);
    }
  }

  /**
   * Shares the generated A4 PDF through the native share sheet. On mobile,
   * choose WhatsApp in that sheet to send the attached bill file.
   */
  async function shareBillPdf(billToShare, triggerButton) {
    const bill = billToShare || activePreviewBill;
    if (!bill) {
      VBS.App.showToast('Open or create a bill before sharing it.', 'warning');
      return;
    }

    if (!canGeneratePdf()) {
      VBS.App.showToast('PDF sharing is unavailable right now. Use the PDF button to save the bill first.', 'warning');
      return;
    }

    const restoreButton = setPdfActionState(triggerButton, true, 'Preparing PDF…');
    try {
      const result = await createBillPdf(bill);
      const file = typeof global.File === 'function'
        ? new global.File([result.pdf.output('blob')], result.filename, { type: 'application/pdf' })
        : null;
      const sharePayload = { files: file ? [file] : [], title: result.filename };
      let canUseNativeShare = Boolean(file) &&
        global.navigator &&
        typeof global.navigator.share === 'function';
      if (canUseNativeShare && global.navigator.canShare) {
        try {
          canUseNativeShare = global.navigator.canShare(sharePayload);
        } catch (err) {
          canUseNativeShare = false;
        }
      }

      if (canUseNativeShare) {
        try {
          await global.navigator.share(sharePayload);
          VBS.App.showToast('PDF shared successfully.', 'success');
        } catch (err) {
          if (err && err.name !== 'AbortError') {
            VBS.App.showToast('Could not open sharing. The PDF has been downloaded instead.', 'info');
            result.pdf.save(result.filename);
          }
        }
      } else {
        result.pdf.save(result.filename);
        VBS.App.showToast('PDF downloaded. Attach ' + result.filename + ' in WhatsApp to send it.', 'info');
      }
    } catch (err) {
      VBS.App.showToast('Could not create the PDF. Please try the PDF button or print as PDF.', 'danger');
    } finally {
      restoreButton();
    }
  }

  /**
   * Download PDF via html2canvas + jsPDF when available, with reliable browser Save-as-PDF fallback.
   */
  async function downloadBillPdf(billToExport) {
    const bill = billToExport || activePreviewBill;
    if (!bill) return;

    const btn = document.getElementById('btn-preview-download-pdf');

    // Ensure target is rendered cleanly even if triggered directly from Bill History
    const stage = document.getElementById('print-stage');
    const wasHidden = stage.classList.contains('d-none');
    if (billToExport && wasHidden) {
      activePreviewBill = billToExport;
    }

    if (!canGeneratePdf()) {
      if (wasHidden) {
        openPreview(bill, { backLabel: 'Close Preview', autoPrint: true });
      } else {
        printCurrentBill();
      }
      VBS.App.showToast('Use "Save as PDF" in the Print dialog to save the A4 PDF.', 'info');
      return;
    }

    const restoreButton = btn && !wasHidden ? setPdfActionState(btn, true, 'Creating PDF…') : function () {};

    try {
      const result = await createBillPdf(bill);
      result.pdf.save(result.filename);
      VBS.App.showToast('Downloaded ' + result.filename, 'success');
    } catch (err) {
      VBS.App.showToast('Opening print dialog — choose "Save as PDF" to export.', 'info');
      if (wasHidden) {
        openPreview(bill, { backLabel: 'Close Preview', autoPrint: true });
      } else {
        printCurrentBill();
      }
    } finally {
      restoreButton();
    }
  }

  function init() {
    const btnBack = document.getElementById('btn-preview-back');
    const btnPrint = document.getElementById('btn-preview-print');
    const btnPdf = document.getElementById('btn-preview-download-pdf');
    const btnWhatsApp = document.getElementById('btn-preview-share-whatsapp');

    if (btnBack) btnBack.addEventListener('click', closePreview);
    if (btnPrint) btnPrint.addEventListener('click', printCurrentBill);
    if (btnPdf) {
      btnPdf.addEventListener('click', function () {
        downloadBillPdf(null);
      });
    }
    if (btnWhatsApp) btnWhatsApp.addEventListener('click', function (event) { shareBillPdf(null, event.currentTarget); });

    global.addEventListener('resize', updatePreviewScale);

    // Escape closes preview stage if open
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const stage = document.getElementById('print-stage');
        if (stage && !stage.classList.contains('d-none')) {
          closePreview();
        }
      }
    });
  }

  VBS.BillTemplate = {
    init: init,
    renderBillInto: renderBillInto,
    openPreview: openPreview,
    closePreview: closePreview,
    printCurrentBill: printCurrentBill,
    downloadBillPdf: downloadBillPdf,
    shareBillPdf: shareBillPdf
  };
})(window);

