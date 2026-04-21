sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel"
], function (Controller, JSONModel) {
    "use strict";

    return Controller.extend("com.duhamel.project3.controller.EmailSuccess", {

        onInit: function () {
            var oModel = new JSONModel({
                email:   "",
                count:   0,
                message: ""
            });
            this.getView().setModel(oModel, "successModel");

            this.getOwnerComponent()
                .getRouter()
                .getRoute("EmailSuccess")
                .attachPatternMatched(this._onPatternMatched, this);
        },

        _onPatternMatched: function (oEvent) {
            var oArgs  = oEvent.getParameter("arguments");
            var sEmail = decodeURIComponent(oArgs.email || "");
            var iCount = parseInt(oArgs.count || "1", 10);

            var sMessage = iCount === 1
                ? "1 e-mail a été envoyé avec succès à :"
                : iCount + " e-mails ont été envoyés avec succès à :";

            // Simple setProperty — le binding s'occupe du reste
            var oModel = this.getView().getModel("successModel");
            oModel.setProperty("/email",   sEmail);
            oModel.setProperty("/count",   iCount);
            oModel.setProperty("/message", sMessage);
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("IdocList");
        }
    });
});